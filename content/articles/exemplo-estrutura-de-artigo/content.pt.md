<!-- Rascunho de demonstração. Mantenha "status": "draft" ou apague esta pasta. -->

## Texto e listas

Parágrafos comuns, **negrito**, *itálico*, `código inline` e [links externos](https://www.lpi.org/).

- Item de lista
- Outro item

## Comandos Linux

```bash
journalctl -u nginx --since "1 hour ago" --no-pager
ss -tulpn | grep LISTEN
```

## Diagramas

Blocos `mermaid` são renderizados como diagramas no navegador:

```mermaid
flowchart LR
  A[Agente] --> B[Servidor de monitoramento]
  B --> C[Banco de dados]
  B --> D[Painéis]
```

## Tabelas

| Comando | Uso |
| --- | --- |
| `df -h` | Uso de disco |
| `free -m` | Uso de memória |

> Citações e observações também são suportadas.
