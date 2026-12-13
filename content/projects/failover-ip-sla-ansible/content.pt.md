## Contexto

Servidores Linux com dois caminhos de saída (um link principal e um de contingência) precisam trocar de rota sozinhos quando o principal deixa de alcançar os destinos importantes. Equipamentos de rede fazem isso com IP-SLA. Em Linux, não existe um equivalente pronto que olhe para **destinos reais**, e não só para o gateway.

## Problema ou necessidade

- Detectar a falha pelo que importa: a perda de alcance aos destinos críticos, não apenas o gateway parar de responder.
- Trocar a rota sem intervenção manual e voltar ao link principal quando ele se recuperar.
- Implantar e operar o mesmo mecanismo em vários servidores e sites, cada um com seus gateways e destinos.
- Dar visibilidade do estado do failover no monitoramento.

## Solução implementada

Um **agente IP-SLA** instalado por uma role Ansible, com os scripts gerados a partir de templates **Jinja2**:

- `ip-sla-check.sh` testa os destinos monitorados **em paralelo**, pela interface do link principal, e considera o link saudável quando pelo menos `min_ok` destinos respondem;
- `ip-sla-switch.sh` aplica a rota primária ou a de backup conforme o resultado e registra a decisão no syslog (`logger -t ip-sla`);
- um **systemd timer** executa a checagem no intervalo configurado;
- as rotas ficam em uma tabela dedicada (`rt2`), selecionada por uma **regra de política** (`ip rule`) criada por um serviço systemd próprio;
- o deploy remove o Keepalived, se existir, para evitar dois mecanismos disputando a rota.

## Arquitetura técnica

```text
systemd timer ─► ip-sla-switch.sh ─► ip-sla-check.sh (ping paralelo nos destinos)
                        │
            ok ─────────┼──────── falha
            ▼                      ▼
   rota via gateway primário   rota via gateway backup
            └──── tabela rt2 + ip rule (policy routing) ────┘
```

As variáveis ficam em `group_vars`: valores globais em `all.yml` e particularidades de cada site em arquivos de grupo, que sobrescrevem os globais.

```yaml
ip_sla:
  table_name: "rt2"
  table_id: 200
  policy_rule_priority: 1000
  gw_primary: "<gateway primário>"
  gw_backup: "<gateway backup>"
  tracked_dests: ["<destino 1>", "<destino 2>", "<destino 3>"]
  min_ok: 1
  timer_every: "30s"
```

## Detalhes da implementação

A operação do dia a dia também é feita por playbooks:

| Playbook | Função |
| --- | --- |
| `deploy_ip_sla_timer.yml` | Instala o agente, as unidades systemd e já aplica a rota correta |
| `force_primary.yml` / `force_backup.yml` | Força manualmente um dos caminhos |
| `reset_ip_sla.yml` | Reinicia o estado, com `prime_mode=backup` ou `none` |
| `deactivate_failover.yml` | Desliga o failover sem desinstalar |
| `show_rt2.yml` | Gera um relatório HTML da tabela de rotas |
| `clear_table.yml` / `uninstall_ip_sla.yaml` | Limpeza e remoção completa |
| `deploy_monitoring_zabbix.yml` / `deploy_monitoring_gw.yml` | Instala as checagens usadas pelo Zabbix |

## Aprendizados

- Testar destinos reais, em paralelo e com limiar mínimo, evita trocas de rota por uma única perda de pacote.
- Separar código (roles e templates) de dados (`group_vars`) permite reaproveitar a mesma solução em sites diferentes.
- Ter playbooks de operação (forçar, resetar, desativar) é tão importante quanto o deploy.

> Os endereços e nomes do ambiente real foram omitidos. O código está em repositório privado.
