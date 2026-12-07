const { CompactSign } = require('jose');

// Signs a Request Object with ES256 and the verifier leaf certificate in the x5c header (x509_* client id prefixes)
async function createX509RequestObjectJWT(payload, certificateDer, privateKey) {
    // client_metadata is a JSON object in a Request Object, but the by value flow passes it as a JSON string
    const requestObject = typeof payload.client_metadata === 'string'
        ? {...payload, client_metadata: JSON.parse(payload.client_metadata)}
        : payload;

    const protectedHeader = {
        typ: 'oauth-authz-req+jwt',
        alg: 'ES256',
        x5c: [certificateDer.toString('base64')],
    };

    return new CompactSign(new TextEncoder().encode(JSON.stringify(requestObject)))
        .setProtectedHeader(protectedHeader)
        .sign(await privateKey);
}

module.exports = {
    createX509RequestObjectJWT,
};
