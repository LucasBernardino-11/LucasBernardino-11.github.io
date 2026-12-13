## Contexto

Algumas métricas de equipamentos de rede 5G só ficam disponíveis por uma interface web/HTTP, sem suporte a SNMP ou a um agente do Zabbix.

## Solução implementada

Um script Bash usado como **External check** no Zabbix (`script[ID,INSTANCE,HOST,DATA,KEY]`), que também aceita os parâmetros em formato CSV para testes manuais:

- monta a requisição para a API do equipamento e faz a chamada com `curl`, com **timeout e novas tentativas**;
- localiza o bloco de dados na resposta e, com um trecho em Python, extrai o **último valor da métrica para a célula** pedida;
- em qualquer falha (parâmetros inválidos, resposta vazia, formato inesperado), **devolve 0 e registra o motivo em log**, guardando a última resposta completa para diagnóstico.

## Aprendizados

- Quando o equipamento não oferece SNMP, um External check bem tratado traz a métrica para o mesmo lugar das demais.
- Falhar de forma previsível e registrada facilita o diagnóstico sem quebrar o item no Zabbix.
