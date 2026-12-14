> **Quer montar no seu ambiente?** Veja o [tutorial passo a passo](/artigos/tacacs-active-directory-pam-sssd/).

## Contexto

O acesso administrativo a switches, roteadores e firewalls costuma ficar espalhado em contas locais, difíceis de auditar e de revogar. O TACACS+ resolve a centralização, mas o **tac_plus não tem integração nativa com o Active Directory**: usuários e permissões precisam ser mantidos à mão no arquivo de configuração.

## Objetivos

- Usar a **mesma senha do AD** para acessar os equipamentos de rede.
- Definir o nível de privilégio pelo **grupo do AD**, sem editar o tac_plus manualmente.
- Remover o acesso automaticamente quando a pessoa sai do grupo.
- Manter contas locais de contingência funcionando se o AD ficar indisponível.

## Solução implementada

A solução combina três peças:

- **PAM + SSSD** validam a senha do usuário direto no AD (o servidor Linux é ingressado no domínio com `realm join`);
- o **tac_plus** cuida da autorização, com `login = PAM` para cada usuário;
- o script **`tacacs-ad-sync.sh`**, agendado por um **systemd timer**, lê os grupos do AD e regera o `tac_plus.conf`.

| Grupo no AD | Grupo no TACACS+ | Privilégio |
| --- | --- | --- |
| `tacacs-administrador` | `tacacs-administrador` | 15 |
| `tacacs-leitura` | `tacacs-leitura` | 7 |
| nenhum dos dois | `DEFAULT` | acesso negado |

## Detalhes da implementação

A cada execução, o script:

1. lista os usuários do domínio com `getent passwd`, ignorando contas de máquina;
2. consulta os grupos de cada usuário com `id` e classifica o acesso;
3. gera uma entrada `user = "..." { member = ...; login = PAM }` por usuário;
4. junta cabeçalho, grupos fixos (incluindo o grupo local de contingência) e usuários em um novo `tac_plus.conf`;
5. **valida a sintaxe com `tac_plus -P`** e, se houver erro, mantém a configuração atual;
6. só faz backup e reinicia o serviço quando o arquivo realmente mudou.

O serviço PAM `tac_plus` tenta primeiro a conta local (`pam_unix`) e depois o AD (`pam_sss`), garantindo o acesso de contingência. Nomes de grupos, privilégios e caminhos ficam em um arquivo de configuração, sem necessidade de editar o script.

```bash
cp systemd/tacacs-sync.service systemd/tacacs-sync.timer /etc/systemd/system/
systemctl daemon-reload
systemctl enable --now tacacs-sync.timer
```

O repositório inclui exemplos de `sssd.conf`, do PAM, do `tac_plus.conf` gerado e da configuração AAA em Cisco IOS, além de guias de testes, operação e solução de problemas.

## Aprendizados

- Validar a configuração gerada antes de aplicar é o que torna seguro automatizar um serviço de autenticação.
- Detalhes como `enumerate = True` no SSSD e o relógio sincronizado com o AD (Kerberos) decidem se a integração funciona.
- Publicado como código aberto (licença MIT) para a comunidade.
