## Contexto

Em um parque com servidores HP e Dell, cada fabricante usa uma ferramenta diferente para consultar a controladora RAID. Verificar o estado de arrays, discos e baterias servidor a servidor é lento e fácil de esquecer.

## Solução implementada

Um playbook Ansible que, em cada host:

- **detecta a ferramenta disponível**: `hpacucli`, `ssacli` ou `hpssacli` para HP Smart Array, e `MegaCli64` para Dell/LSI MegaRAID;
- coleta o **modelo do servidor** com `dmidecode`;
- extrai modelo e firmware da controladora, estado da bateria/cache, nível e estado do RAID e situação dos discos;
- consolida tudo em um **relatório HTML** único, com variantes ordenadas e com cache de coleta.

## Aprendizados

- Detectar o fabricante em tempo de execução permite um único playbook para o parque inteiro.
- O mesmo conhecimento de MegaCli e ssacli foi reaproveitado depois na verificação de hardware do [ProxSentinel](../proxsentinel/).
