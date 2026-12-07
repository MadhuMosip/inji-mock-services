# Testing mDoc credentials

This guide is for downloading and checking mock mDoc credentials (mDL and Photo ID), including status-list cases. Use the catalog or QR page, then the POST API if you need to change status after download.

## How to get an mDoc

- **Wallet catalog:** pick the card name below.
- **QR page (`/qr`):** choose **Mobile DL** and a status, or **Photo ID**.

## Web wallet

Add this issuer to the web wallet config. `https://<your-ngrok-url>` is an example — use the public URL of the mock issuer you are running.

```json
{
  "issuer_id": "MockMdocStatus",
  "credential_issuer": "MockMdocStatus",
  "credential_issuer_host": "https://<your-ngrok-url>/v1",
  "display": [
    {
      "name": "Mock mDL status list",
      "logo": {
        "url": "https://mosip.github.io/inji-config/logos/mosipid-logo.png",
        "alt_text": "Mock mDL"
      },
      "title": "Mobile Driving License",
      "description": "mDoc with a token status list",
      "language": "en"
    }
  ],
  "protocol": "OpenId4VCI",
  "client_id": "mpartner-default-mimoto-mdl-released-oidc",
  "client_alias": "mpartner-default-mimoto-mdl-released-oidc",
  "wellknown_endpoint": "https://<your-ngrok-url>/v1/.well-known/openid-credential-issuer",
  "authorization_audience": "https://<your-ngrok-url>/v1/as/token",
  "token_endpoint": "https://api.dev-int-inji.mosip.net/v1/mimoto/get-token/MockMdocStatus",
  "qr_code_type": "OnlineSharing",
  "enabled": "true",
  "credential_issuer_host": "https://<your-ngrok-url>/v1"
}
```

## Catalog

| Wallet card | Configuration id | At download | Wallet GET |
|---|---|---|---|
| mDL Valid | `MdocVerifiableCredential` | Status list **valid** | `/statuslists/1` |
| mDL Revoked | `MdocRevokedVerifiableCredential` | Status list **revoked** | `/statuslists/1` |
| mDL Suspended | `MdocStatusListSuspendedCredential` | Status list **suspended** | `/statuslists/1` |
| mDL Expired | `MdocExpiredVerifiableCredential` | Document expired; status list **valid** | `/statuslists/1` |
| mDL Invalid Status | `MdocStatusListInvalidCredential` | Status-list CWT is invalid (often **Pending**) | `/statuslists/2` |
| Photo ID | `PhotoIdVerifiableCredential` | No status list | — |

Expired is not a status-list value. The mDoc `validUntil` is in the past.

## Change status after download

POST JSON using the **configuration id** (same as the other credentials), then tap **check status** in the wallet.

```http
POST http://localhost:4000/statuslists/{configuration-id}
Content-Type: application/json

{"status":"revoked"}
```

`status` is `valid`, `revoked`, or `suspended`.

Invalid Status also allows `invalid` (broken CWT again) and `valid` (fix CWT).

The wallet fetches `GET /statuslists/1` or `GET /statuslists/2` as CWT. Do not use GET to send JSON.

## After the local server stops

When the mock issuer process stops, the DS (document signer) used to sign mDocs is gone. On the next start a new DS is created. Credentials downloaded before the stop are no longer valid — download them again.
