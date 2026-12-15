# cedarstrailriding.com: DNS zone snapshot (rollback reference)

This snapshot was read from the HostGator portal (Domains → cedarstrailriding.com → DNS) on 2026-12-13,
before any change. The public DNS lookups made the same day match the portal.
The nameservers are the HostGator defaults (`HGNS1.HOSTGATOR.COM`, `HGNS2.HOSTGATOR.COM`). DNSSEC is off.
Email is **Titan** (HostGator Professional Email). In the portal, the "Email service" shows *Expiring on 12/27/2026*.

| Type | Host | Points to | TTL | Portal tag |
|---|---|---|---|---|
| A | autoconfig | 50.6.34.201 | 1 h | hosting |
| A | autodiscover | 50.6.34.201 | 1 h | hosting |
| **A** | **@** | **66.235.200.171** | **4 h** | hosting ← changes at launch |
| A | cpanel | 50.6.34.201 | 4 h | hosting |
| A | ftp | 50.6.34.201 | 4 h | hosting |
| A | localhost | 127.0.0.1 | 1 h | hosting |
| A | webdisk | 50.6.34.201 | 1 h | hosting |
| A | webmail | 50.6.34.201 | 4 h | hosting |
| A | whm | 50.6.34.201 | 1 h | hosting |
| CNAME | mail | hostgator.titan.email | 2 h | email |
| **CNAME** | **www** | **cedarstrailriding.com** | **1 h** | hosting ← changes at launch |
| MX | @ | mx1.titan.email | 2 h | email |
| MX | @ | mx2.titan.email | 2 h | email |
| TXT | @ | `v=DMARC1;p=none;sp=none;adkim=r;aspf=r;pct=100` | 2 h | email |
| TXT | @ | `v=spf1 include:spf.titan.email ~all` | 2 h | email |
| TXT | default._domainkey | `v=DKIM1; k=rsa; p=MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAvLcEiEf4NaB3eEW3Xu6XnBFOYIGr3xVNfVVcsUePtdw+auih2kc5JY6zzSYtrOW2R21INVhhIXVQBJ5r5uhlFqKfSgLMYmE8R2dm/UOOJuS8QpZxPUjj6VzbE8OZOes1aYv78hm40+3BSUnKMWFzPTHA4ZGfJ4o9/Q7SqDjbwsSaVOmjJ2wr8Vykl3jh6MClHr2DBgY40DpGXsG7ivmDYsjxalAApd19JCHEPp4JUiRAbgsie3EWiyg2ElyzoGDc4hOy9i4riGkW3g2HQctsJP/F/pRHnK1CNdGI40OpEyj/tv08h3hoYm/rec9fHEAxoy3/78bMsHjpa3uiHFcbQQIDAQAB;` | 1 h | email |
| TXT | titan1._domainkey | `v=DKIM1; k=rsa; p=MIGfMA0GCSqGSIb3DQEBAQUAA4GNADCBiQKBgQCRYyy0YFlbBAU4loxuA6N2NviigvdBOsnXVgS62YNffUAezv96+knSskiQ155DbiMkLDLsY5iaIBlLWu1gIFjKlWpcg8256KKbETZFO387yX1LHZ3VG2AMULt1DbF23QM2vPcbDbUqLm8pRliStDqoi2NDJpjUMzaKhZ1tVtFB9QIDAQAB` | 2 h | (none) |
| TXT | _dmarc | `v=DMARC1; p=none` | 1 h | hosting |
| SRV | _autodiscover._tcp | cpanelemaildiscovery.cpanel.net | 1 h | hosting |

**Rollback at launch:** set `A @` back to `66.235.200.171` and `CNAME www` back to `cedarstrailriding.com`.
Leave every other record exactly as it is.

Note: there is a DMARC string at `@` as well as the real one at `_dmarc`. The one at `@` has no effect.
It is an email record, so it is left as it is.
