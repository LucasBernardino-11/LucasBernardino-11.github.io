## Contexto

Criar e remover acessos manualmente em vários servidores Linux gera diferenças entre máquinas e esquecimentos na hora de revogar.

## Solução implementada

Três playbooks cobrem o ciclo de vida do acesso:

- **`addUsuarios.yaml`**: cria a conta, define a senha, o grupo (padrão ou informado) e o shell `/bin/bash`, cria o diretório `.ssh` e implanta a chave pública a partir de `keys/<usuário>/.ssh/authorized_keys`;
- **`modUsuarios.yaml`**: altera parâmetros dos usuários, com ou sem troca de senha;
- **`remUsuarios.yaml`**: remove a conta e o diretório home.

Todos aceitam vários usuários por execução, podem ser limitados a hosts específicos e rodam em modo de teste (`--check`) antes da aplicação.

## Aprendizados

- Ter o mesmo fluxo para criar e para revogar acesso evita contas esquecidas.
- O modo `--check` dá segurança para rodar em produção.
