# Source: EU TED (wave 0) – Phase 0 findings

| Item | Finding | Status |
| --- | --- | --- |
| Endpoint | `POST https://api.ted.europa.eu/v3/notices/search` (secondary: `tedweb.api.ted.europa.eu`) | Documented |
| Access | Anonymous, no key | Documented |
| Pagination | `PAGE_NUMBER` (max 15,000 notices per query) or `ITERATION` with `iterationNextToken` (no cap) | Documented |
| Limits | 250 notices per page, 10,000 fields per page (notices × fields) | Documented |
| Request params | `query`, `fields`, `page`, `limit`, `scope` (LATEST/ACTIVE/ALL), `checkQuerySyntax`, `paginationMode`, `iterationNextToken` | Documented |
| Fields confirmed | `publication-number`, `publication-date`, `buyer-name`, `buyer-country` | Documented |
| Fields to verify | `notice-type`, `notice-title`, `classification-cpv`, `deadline-receipt-tender-date-lot`, `links`; response keys | **Unverified** |
| Query date syntax | `publication-date>=YYYYMMDD` used in docs examples for date filters | To verify |
| Rate limits | Not stated in the pages read | **Unknown** – start slow, honour 429/Retry-After |
| Licence | EU Publications Office reuse terms | **Needs human review** before `licence_reviewed: true` |

The live API could not be reached from the build environment (outbound access is allowlisted), so response shapes were not checked. Run `checkQuerySyntax` and one 2-notice request from an unrestricted host, record the response as a real fixture, and update the connector tests.

Sources: https://docs.ted.europa.eu/reuse/search-api.html · https://docs.ted.europa.eu/api/endpoints/ted-europa-eu.html · https://ted.europa.eu/docs/v3
