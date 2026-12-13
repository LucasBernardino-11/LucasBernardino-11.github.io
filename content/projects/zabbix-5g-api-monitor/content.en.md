## Context

Some metrics from 5G network equipment are only available through a web/HTTP interface, without SNMP or Zabbix agent support.

## Solution

A Bash script used as a Zabbix **External check** (`script[ID,INSTANCE,HOST,DATA,KEY]`), which also accepts the parameters as CSV for manual testing:

- builds the request to the equipment API and calls it with `curl`, with **timeouts and retries**;
- finds the data block in the response and, with an embedded Python snippet, extracts the **latest value of the metric for the requested cell**;
- on any failure (invalid parameters, empty response, unexpected format), **returns 0 and logs the reason**, keeping the last full response for troubleshooting.

## Lessons learned

- When equipment doesn't offer SNMP, a well-behaved External check brings the metric into the same place as everything else.
- Failing in a predictable, logged way makes troubleshooting easier without breaking the Zabbix item.
