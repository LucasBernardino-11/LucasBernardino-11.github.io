## Contexto

Em clusters Proxmox VE com dezenas de VMs e contêineres, responder perguntas simples do dia a dia exige juntar dados de vários lugares: qual node está sobrecarregado, para onde dá para mover uma VM sem sobrecarregar o destino, quais máquinas estão com recursos sobrando ou faltando e se algum disco ou controladora RAID está dando sinais de falha.

O ProxSentinel nasceu de um script de linha de comando (`recomenda_pve.py`) que fazia só a recomendação de migração. Ele evoluiu para um painel completo, com histórico, interface web, relatórios e integração com o Zabbix.

## Objetivos

- Centralizar a visão de capacidade e saúde do cluster em um único painel.
- Recomendar ações (migração, dimensionamento, ajustes de desempenho) com o comando pronto, **sem executar nada automaticamente**.
- Aproveitar o Zabbix que já existe: ler o histórico de meses e devolver cada problema como um trigger próprio, sem criar uma segunda central de alarmes.
- Rodar em um único container, com acesso somente leitura ao Proxmox.

## Solução implementada

Aplicação em **Python 3.12 + FastAPI**, empacotada com **Docker Compose** e dados em **SQLite**. A coleta usa a API do Proxmox com um token de papel `PVEAuditor` (somente leitura) e roda em intervalos configuráveis.

| Tela | O que entrega |
| --- | --- |
| Visão geral | Cards por node, gráficos de 24 h, migrações e problemas |
| Problemas | Node offline ou sem quorum, CPU/RAM/IO wait altos, overcommit, storage cheio ou com previsão de encher, backup (vzdump) falho, HA em erro |
| Migrações | Qual VM/CT mover, para onde, efeito previsto na origem e no destino e o comando (`qm migrate`, `pct migrate`, `ha-manager migrate`) |
| Dimensionamento | RAM e vCPU alocadas comparadas ao uso real de 15 a 90 dias, com o novo tamanho sugerido |
| Hardware | SMART, ZFS, controladoras Dell (MegaCli) e HP (hpacucli/ssacli), IPMI, SEL, ECC e erros no log do kernel, via SSH |
| Desempenho | Ajustes de controladora RAID, cache, I/O, memória, CPU, rede e VMs, com script `.sh` comentado por node |
| Relatórios | 24 h, 7 e 30 dias, em PDF ou por e-mail agendado (HTML + CSV) |

## Arquitetura técnica

- **Coletor:** consulta a API do Proxmox (nodes, guests, storages, tarefas, HA, Ceph) e grava as séries no SQLite.
- **Hardware:** a cada 15 minutos, conecta por SSH em cada node e roda um script só de leitura (`smartctl`, `zpool status`, `journalctl -k`, `ipmitool`, MegaCli, hpacucli/ssacli).
- **Análise:** regras de problemas, migração, dimensionamento e desempenho sobre as médias de uso.
- **Zabbix, leitura:** via API, usa a CPU e a memória medidas pelo agente dentro de cada VM e o horário de pico de cada node (p95 das médias horárias).
- **Zabbix, envio:** pelo protocolo do `zabbix_sender` (itens trapper), cada problema vira um trigger que fecha sozinho quando o problema some. O template de importação vem pronto.

## Detalhes da implementação

As sugestões de migração seguem regras conservadoras:

- usam a **média** dos últimos minutos, não o valor instantâneo, para não reagir a picos;
- o destino precisa ter **todos os storages** dos discos do guest e continuar abaixo dos limites de CPU, RAM e IO wait **depois** da migração;
- cada sugestão já desconta a anterior, para não mandar tudo para o mesmo node;
- com o Zabbix integrado, um node folgado agora, mas que lota todo dia no mesmo horário, deixa de ser sugerido como destino;
- VMs com dispositivos `hostpci`/`usb` aparecem como não migráveis.

```bash
# Token somente leitura usado pela coleta
pveum user add monitor@pve --comment "ProxSentinel"
pveum acl modify / --users monitor@pve --roles PVEAuditor
pveum user token add monitor@pve central --privsep 0
```

Um modo de demonstração (`PVE_MOCK=1`) sobe a aplicação com um cluster simulado de 4 nodes e 24 h de histórico, útil para avaliar a interface sem ligar em produção. As telas desta página foram capturadas nesse modo.

## Aprendizados

- Recomendação boa é conservadora: média em vez de pico, checagem do destino depois da mudança e nenhuma ação automática.
- Integrar com a ferramenta de monitoramento que a equipe já usa (Zabbix) vale mais do que criar uma nova central de alertas.
