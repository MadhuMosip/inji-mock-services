// enum for CLIENT_ID_PREFIXES
export const CLIENT_ID_PREFIXES = {
    PRE_REGISTERED: "pre-registered",
    REDIRECT_URI: "redirect_uri",
    DID: "did",
    X509_HASH: "x509_hash",
    X509_SAN_DNS: "x509_san_dns"
}

// enum for spec versions
export const SPEC_VERSIONS = {
    V_1_0: "version-1.0",
    DRAFT_23: "draft-23",
    // DRAFT_21: "draft-21",
}

// enum for request modes
export const REQUEST_MODES = {
    BY_VALUE: "by_value",
    BY_REFERENCE: "by_reference"
}

// enum for response modes
export const RESPONSE_MODES = {
    DIRECT_POST: "direct_post",
    DIRECT_POST_JWT: "direct_post.jwt"
}

// enum for the algorithm a request object is signed with
export const SIGNING_ALGORITHMS = {
    EDDSA: "EdDSA",
    ES256: "ES256"
}

// enum for support types
