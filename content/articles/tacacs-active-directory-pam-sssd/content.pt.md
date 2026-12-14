Se a sua equipe acessa switches, roteadores e firewalls com contas locais, você conhece o problema: cada equipamento tem a sua lista de usuários, ninguém sabe ao certo quem ainda tem acesso e, quando alguém sai da empresa, é preciso lembrar de remover a conta em cada um deles.

O TACACS+ resolve a centralização. O problema é que o **tac_plus**, servidor TACACS+ mais usado em Linux, **não conversa com o Active Directory**: os usuários e as permissões ficam escritos à mão no `tac_plus.conf`.

Neste tutorial, você vai montar uma integração em que:

- o usuário entra no equipamento com **a mesma senha do AD**;
- o **grupo do AD** define o nível de privilégio (neste exemplo, administrador ou somente leitura, mas você pode criar quantos perfis quiser);
- quem sai do grupo **perde o acesso sozinho**, sem ninguém editar arquivo;
- contas locais de contingência continuam funcionando se o AD cair.

Todo o código está no repositório [tacacs-ad-integration](https://github.com/LucasBernardino-11/tacacs-ad-integration) (licença MIT).

## Como a solução funciona

A ideia é dividir o trabalho entre três peças, cada uma fazendo o que sabe fazer melhor:

| Peça | Responsabilidade |
| --- | --- |
| **SSSD** | Faz o Linux "enxergar" os usuários e grupos do AD |
| **PAM** | Valida a senha: primeiro conta local, depois o AD |
| **tac_plus** | Responde ao equipamento e define o privilégio |
| **Script de sincronização** | Lê os grupos do AD e regera o `tac_plus.conf` a cada 10 minutos |

```mermaid
flowchart LR
  U[Administrador] -->|SSH| E[Switch / Roteador]
  E -->|TACACS+ TCP 49| T[tac_plus]
  T -->|login = PAM| P[PAM + SSSD]
  P -->|Kerberos| AD[(Active Directory)]
  S[tacacs-ad-sync.sh] -->|lê grupos| AD
  S -->|gera e valida| T
```

O ponto central é a diretiva `login = PAM` do tac_plus: em vez de guardar a senha no arquivo, ele pergunta ao PAM, e o PAM pergunta ao AD. Assim a **autenticação** (senha) fica no AD, e o script só precisa cuidar da **autorização** (qual grupo cada usuário recebe).

## Pré-requisitos

- Um servidor Linux. O projeto foi testado em **CentOS 7** e deve funcionar em RHEL, Rocky e Alma 8/9 com pequenos ajustes.
- **tac_plus com suporte a PAM** (versão da Shrubbery, `F4.0.4.x`).
- Uma conta do AD com permissão para ingressar máquinas no domínio.
- DNS do servidor apontando para os controladores de domínio.
- **Relógio sincronizado** com o AD (chrony/NTP). O Kerberos recusa logins com mais de 5 minutos de diferença.
- Dois grupos no AD: `tacacs-administrador` e `tacacs-leitura`.

Nos exemplos, o domínio é `exemplo.com.br`. Troque pelo seu. Todos os comandos são executados como **root**.

## 1. Ingressar o servidor no AD

```bash
yum install -y realmd sssd oddjob oddjob-mkhomedir adcli samba-common-tools krb5-workstation
# EL8/EL9: dnf install -y ...

realm discover exemplo.com.br
realm join -U administrador exemplo.com.br
systemctl enable --now sssd realmd
```

O `realm join` já gera o `/etc/sssd/sssd.conf`. Falta **uma linha**, na seção do domínio:

```ini
[domain/exemplo.com.br]
# ...o que o realm join gerou...
enumerate = True
```

> Este é o detalhe que mais derruba a integração. Sem `enumerate = True`, o `getent passwd` não lista os usuários do AD, e o script de sincronização não encontra ninguém.

```bash
systemctl restart sssd
id joao.silva@exemplo.com.br               # deve mostrar os grupos do AD
getent passwd | grep '@exemplo.com.br'     # deve listar os usuários
```

Só siga em frente quando esses dois comandos responderem corretamente.

## 2. Instalar o tac_plus

Instale o **tac_plus da Shrubbery com suporte a PAM**, pelo pacote da sua distribuição ou compilando o código-fonte, e confira:

```bash
which tac_plus
tac_plus -v
systemctl status tac_plus
```

> No Debian/Ubuntu, o pacote `tacacs+` usa `/etc/tacacs+/tac_plus.conf` e o serviço `tacacs_plus`. Basta ajustar esses caminhos no arquivo de configuração do script (passo 4).

## 3. Configurar o PAM

Quando um usuário tem `login = PAM`, o tac_plus usa o serviço PAM chamado `tac_plus`. Crie o arquivo `/etc/pam.d/tac_plus`:

```text
#%PAM-1.0
auth     sufficient  pam_unix.so
auth     sufficient  pam_sss.so use_first_pass
auth     required    pam_deny.so

account  sufficient  pam_unix.so
account  sufficient  pam_sss.so
account  required    pam_deny.so
```

A ordem importa: o `pam_unix` vem primeiro para que **contas locais de contingência** funcionem mesmo com o AD fora do ar. Se a conta não for local, o `pam_sss` valida no AD. Se nenhum dos dois aceitar, o `pam_deny` nega.

## 4. O script de sincronização

Esta é a peça que transforma grupos do AD em permissões do TACACS+. Vale entender a lógica antes de instalar, porque você pode adaptá-la para outros cenários.

**a) Listar os usuários do domínio**, descartando contas de máquina (que terminam em `$`):

```bash
getent passwd | cut -d: -f1 \
  | awk -v d="@exemplo.com.br" 'index(tolower($0), d) && $0 !~ /\$/' \
  | sort -u
```

**b) Classificar cada usuário pelo grupo**:

```bash
grupos="$(id -nG "$usuario")"
if pertence_ao_grupo "$grupos" "tacacs-administrador"; then grupo_tacacs="tacacs-administrador"
elif pertence_ao_grupo "$grupos" "tacacs-leitura";     then grupo_tacacs="tacacs-leitura"
else                                                        grupo_tacacs="DEFAULT"
fi
```

**c) Gerar a entrada de cada usuário**, sem senha, delegando ao PAM:

```text
user = "joao.silva@exemplo.com.br" {
    member = tacacs-administrador
    login = PAM
}
```

**d) Montar o arquivo final** com a chave, os grupos fixos e os usuários. Os grupos definem o privilégio, e o `DEFAULT` nega o acesso a quem não está em nenhum grupo autorizado:

```text
group = tacacs-administrador {
    default service = permit
    service = exec { priv-lvl = 15 }
}

group = tacacs-leitura {
    default service = permit
    service = exec { priv-lvl = 7 }
}

group = DEFAULT {
    default service = deny
}
```

**e) Aplicar com segurança.** Esta parte é a que torna seguro automatizar um serviço de autenticação:

- o arquivo novo é **validado com `tac_plus -P`** antes de qualquer coisa; se houver erro de sintaxe, a configuração atual é mantida;
- se o conteúdo **não mudou**, o serviço **não é reiniciado**;
- se mudou, o arquivo anterior vai para `/etc/tacacs+/backup/` antes da troca;
- um `flock` impede duas execuções ao mesmo tempo (timer e execução manual).

### Instalação

```bash
git clone https://github.com/LucasBernardino-11/tacacs-ad-integration.git
cd tacacs-ad-integration

install -m 750 scripts/tacacs-ad-sync.sh /usr/local/bin/tacacs-ad-sync.sh
mkdir -p /etc/tacacs+
install -m 600 config/tacacs-ad-sync.conf.example /etc/tacacs+/tacacs-ad-sync.conf
vi /etc/tacacs+/tacacs-ad-sync.conf
```

No arquivo de configuração, ajuste pelo menos o domínio e a chave. Os nomes dos grupos e os níveis de privilégio também ficam ali, então você não precisa editar o script:

```bash
AD_DOMAIN="exemplo.com.br"
TACACS_KEY="TROQUE-POR-UMA-CHAVE-FORTE"   # gere com: openssl rand -base64 32
ADMIN_GROUP="tacacs-administrador"
READ_GROUP="tacacs-leitura"
ADMIN_PRIV=15
READ_PRIV=7
```

Faça backup do `tac_plus.conf` atual e rode a primeira sincronização à mão:

```bash
cp -p /etc/tac_plus.conf /root/tac_plus.conf.antes-da-integracao
/usr/local/bin/tacacs-ad-sync.sh
```

Na primeira execução, o script cria `/etc/tacacs+/grupos_fixos.conf` com os grupos padrão e um grupo `netadmin` para contas locais de contingência. Esse arquivo passa a ser seu: o script nunca o sobrescreve.

### Quer mais perfis além de administrador e leitura?

Os dois grupos deste tutorial são só um exemplo. Você pode criar quantos perfis precisar, por exemplo um de operação (nível 10) ou um de suporte N1. Para cada perfil novo:

**1. Crie o grupo no AD**, por exemplo `tacacs-operacao`.

**2. Declare o grupo e o nível** em `/etc/tacacs+/tacacs-ad-sync.conf`:

```bash
OPER_GROUP="tacacs-operacao"
OPER_PRIV=10
```

**3. Inclua o grupo na classificação** do `tacacs-ad-sync.sh`. A ordem dos `elif` define a prioridade quando alguém está em mais de um grupo, então coloque do mais alto para o mais baixo:

```bash
if pertence_ao_grupo "$grupos" "$ADMIN_GROUP"; then
    grupo_tacacs="$ADMIN_GROUP"; admins=$((admins + 1))
elif pertence_ao_grupo "$grupos" "$OPER_GROUP"; then
    grupo_tacacs="$OPER_GROUP"
elif pertence_ao_grupo "$grupos" "$READ_GROUP"; then
    grupo_tacacs="$READ_GROUP"; leitura=$((leitura + 1))
else
    ...
fi
```

**4. Defina o privilégio do grupo** em `/etc/tacacs+/grupos_fixos.conf`. Esse arquivo só é gerado na primeira execução, então o bloco novo precisa ser acrescentado à mão:

```text
group = tacacs-operacao {
    default service = permit
    service = exec {
        priv-lvl = 10
    }
}
```

**5. Rode a sincronização** (`systemctl start tacacs-sync.service`). O script valida a sintaxe antes de aplicar, então um erro de digitação não derruba o serviço.

No equipamento, lembre de definir quais comandos cada nível intermediário pode executar. No Cisco IOS, isso é feito com `privilege exec level`.

## 5. Agendar com systemd timer

Em vez do cron, use um par service + timer do systemd, que dá logs no `journalctl` e evita execução se o SSSD não estiver de pé:

```ini
# /etc/systemd/system/tacacs-sync.service
[Unit]
Description=Sincroniza usuarios do Active Directory no TACACS+
After=network-online.target sssd.service
Requires=sssd.service

[Service]
Type=oneshot
ExecStart=/usr/local/bin/tacacs-ad-sync.sh
```

```ini
# /etc/systemd/system/tacacs-sync.timer
[Timer]
OnBootSec=1min
OnUnitActiveSec=10min
Persistent=true

[Install]
WantedBy=timers.target
```

```bash
systemctl daemon-reload
systemctl enable --now tacacs-sync.timer
systemctl list-timers | grep tacacs-sync
```

Para aplicar uma mudança de grupo na hora, sem esperar o timer:

```bash
sss_cache -E                          # limpa o cache do SSSD
systemctl start tacacs-sync.service
journalctl -u tacacs-sync.service -n 20
```

## 6. Liberar a porta 49

```bash
firewall-cmd --permanent --add-port=49/tcp
firewall-cmd --reload
```

Sempre que possível, restrinja a porta 49 à rede de gerência dos equipamentos.

## 7. Configurar o equipamento (Cisco IOS)

> **Antes de ativar o AAA**, crie um usuário local e mantenha uma sessão aberta até confirmar que o login via TACACS+ funciona. É assim que se evita ficar trancado fora do equipamento.

```text
username contingencia privilege 15 secret <SENHA_LOCAL_FORTE>

aaa new-model

tacacs server TACACS-AD
 address ipv4 <IP_DO_SERVIDOR>
 key <CHAVE>

aaa group server tacacs+ TACACS-AD-GRP
 server name TACACS-AD

aaa authentication login default group TACACS-AD-GRP local
aaa authorization exec default group TACACS-AD-GRP local if-authenticated
aaa accounting exec default start-stop group TACACS-AD-GRP
aaa accounting commands 15 default start-stop group TACACS-AD-GRP
```

O `local` no final das linhas de autenticação e autorização é a rede de segurança: se o servidor TACACS+ não responder, o equipamento usa a conta local.

O usuário faz login no mesmo formato do SSSD: `joao.silva@exemplo.com.br`.

## 8. Testar

```bash
ss -tlnp | grep :49                       # o tac_plus está escutando?
nc -zv <ip_do_servidor> 49                # a partir da rede dos equipamentos
id joao.silva@exemplo.com.br              # o usuário está no grupo certo?
grep -A3 'joao.silva@exemplo.com.br' /etc/tac_plus.conf
su - joao.silva@exemplo.com.br            # a senha passa pelo PAM/AD?
tail -f /var/log/secure /var/log/tac_plus.acct
```

Depois, entre no equipamento com um usuário de cada grupo e confira o nível com `show privilege`.

## Problemas comuns

| Sintoma | Causa provável | Solução |
| --- | --- | --- |
| "nenhum usuário do domínio encontrado" | Falta `enumerate = True` ou SSSD parado | Ajuste o `sssd.conf` e confira `getent passwd` |
| Usuário recém-adicionado ao grupo não aparece | Cache do SSSD | `sss_cache -E && systemctl restart sssd` e sincronize |
| Senha certa, mas o login falha | Relógio fora de sincronia (Kerberos) ou chave diferente | Compare `date` com o AD e confira a `key` nos dois lados |
| `tac_plus` não sobe após editar `grupos_fixos.conf` | Erro de sintaxe | `tac_plus -P -C /etc/tac_plus.conf` mostra a linha |
| Equipamento não alcança o servidor | Firewall ou rota | `nc -zv <ip> 49` a partir da rede de gerência |

## Operação do dia a dia

Depois de pronto, a gestão de acesso sai do servidor e vai para o AD:

- **dar acesso de administrador:** colocar o usuário em `tacacs-administrador`;
- **dar acesso de leitura:** colocar em `tacacs-leitura`;
- **remover acesso:** tirar dos grupos ou desativar a conta no AD;
- **voltar uma configuração:** copiar um arquivo de `/etc/tacacs+/backup/`.

> Não edite o `/etc/tac_plus.conf` à mão: ele é regerado a cada sincronização. Ajustes fixos vão em `/etc/tacacs+/grupos_fixos.conf`.

## Segurança

- Os arquivos com a chave do TACACS+ (`tacacs-ad-sync.conf` e `tac_plus.conf`) devem ter `chmod 600`, dono `root`.
- Use uma chave longa e aleatória (`openssl rand -base64 32`).
- Mantenha sempre uma conta local de contingência nos equipamentos e no grupo `netadmin`.
- Restrinja a porta 49/TCP à rede de gerência.

## Próximos passos

O projeto é aberto a contribuições, principalmente:

- exemplos para outros fabricantes (Juniper, Huawei, MikroTik, Fortinet, Datacom);
- testes em outras distribuições;
- mais níveis de privilégio e autorização por comando.

Código completo, exemplos e o manual estão em [github.com/LucasBernardino-11/tacacs-ad-integration](https://github.com/LucasBernardino-11/tacacs-ad-integration). Se você implementar no seu ambiente, conte como foi.
