<!-- Demo draft. Keep "status": "draft" or delete this folder. -->

## Text and lists

Regular paragraphs, **bold**, *italic*, `inline code` and [external links](https://www.lpi.org/).

- List item
- Another item

## Linux commands

```bash
journalctl -u nginx --since "1 hour ago" --no-pager
ss -tulpn | grep LISTEN
```

## Diagrams

`mermaid` blocks are rendered as diagrams in the browser:

```mermaid
flowchart LR
  A[Agent] --> B[Monitoring server]
  B --> C[Database]
  B --> D[Dashboards]
```

## Tables

| Command | Use |
| --- | --- |
| `df -h` | Disk usage |
| `free -m` | Memory usage |

> Quotes and notes are supported too.
