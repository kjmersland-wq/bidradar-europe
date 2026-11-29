# Phase 0 findings: waves 1 and 2 (desk research, not live-tested)

All statements come from public documentation read on 2026-11-29. The build environment cannot reach these hosts, so nothing here was tested against a live response. `licence_reviewed` stays `false` for every source until a person has read the licence and terms.

| Source | Free access | Format | Licence found | Open questions |
| --- | --- | --- | --- | --- |
| UK Find a Tender | Yes, no authentication | OCDS 1.1 JSON, `GET /api/1.0/ocdsReleasePackages?updatedFrom=&updatedTo=` | Open Government Licence v3.0 | Rate limits (503 with `Retry-After` seen in docs) |
| UK Contracts Finder | Yes | OCDS JSON, `GET /Published/Notices/OCDS/Search?publishedFrom=&publishedTo=&stages=&limit=&cursor=` | Open Government Licence v3.0 | Output is OCDS 1.0 with some 1.1 additions |
| France BOAMP | Yes | API on data.gouv.fr plus XML files over HTTPS; schema v230 for notices since March 2015 | Licence Ouverte (Etalab) | eForms transition since Jan 2024; reported gaps for some fields (award date) |
| Poland BZP (e-Zamówienia) | Reported free, no registration for reading | JSON API with a published OpenAPI file | Not found in a primary source | Terms of reuse need a primary-source check |
| Germany Bekanntmachungsservice | Free public portal | eForms-DE export via an OpenData Swagger endpoint | Not found | Licence and rate limits |
| Spain PLACSP | Yes | Atom feeds, max 500 entries per file, updated daily; same tender can appear once per modification | Not found in results | Licence; deduplicate by modification |
| Netherlands TenderNed | **Conflicting sources** | XML | CC-0 on data.overheid.nl | One source says username and password are required, others say no authentication |
| Norway Doffin | Annual CSV files only; no API listed | CSV | NLOD (open licence) | Above-threshold notices also reach TED, so TED already covers them |

## Recommended build order

1. UK Find a Tender and Contracts Finder with one shared OCDS connector.
2. France BOAMP.
3. Poland BZP.
4. Germany and Spain.
5. Netherlands only after the access question is settled; Norway through TED plus the annual CSV for history.

## Sources

- https://www.find-tender.service.gov.uk/apidocumentation/1.0/GET-ocdsReleasePackages
- https://data.open-contracting.org/en/publication/41
- https://www.contractsfinder.service.gov.uk/apidocumentation
- https://data.open-contracting.org/en/publication/128
- https://www.data.gouv.fr/datasets/api-boamp
- https://huggingface.co/datasets/french-open-data/api-boamp/blob/main/README.md
- https://www.gov.pl/cyfryzacja/standardy-uslug-i-danych-dla-platformy-e-zamowienia-udostepniamy-ostatnia-trzecia-czesc
- https://vergabeblog.de/2023-10-31/bescha-erfolgreicher-start-des-datenservice-oeffentlicher-einkauf/
- https://data.open-contracting.org/ru/publication/136
- https://www.hacienda.gob.es/en-GB/GobiernoAbierto/Datos Abiertos/Paginas/LicitacionesContratante.aspx
- https://data.overheid.nl/dataset/aankondigingen-van-overheidsopdrachten---tenderned
- https://data.norge.no/en/datasets/a77b0408-85f9-3e12-8a66-8d500b492e9d
