const {
  nonce, state, responseUri, REQUEST_MODES, SPEC_VERSIONS, REQUEST_SIGNING_SUPPORT_MODES, ResponseModes
} = require("../constants");
const {getVerifierMetadata} = require("../VerifierMetadata");
const {dcqlQuery} = require("../presentation-request/DCQLQuery");
const {x509SanDnsClientId} = require("../x509SanDns");

const x509SanDnsAuthorizationRequestVersion1 = {
  "client_id": x509SanDnsClientId,
  "response_type": "vp_token",
  "response_mode": "direct_post",
  "dcql_query": dcqlQuery,
  "nonce": nonce,
  "state": state,
  "response_uri": responseUri,
  "client_metadata": getVerifierMetadata(ResponseModes.DIRECT_POST, SPEC_VERSIONS.V_1_0),
}

const x509SanDnsAuthorizationRequestParamsVersion1 = {
  "client_id": x509SanDnsClientId,
  "request_uri_method": "post"
}

const map = {
  [REQUEST_SIGNING_SUPPORT_MODES.SIGNED_REQUEST_SUPPORTED]: true,
  [REQUEST_SIGNING_SUPPORT_MODES.UNSIGNED_REQUEST_SUPPORTED]: false,
  [REQUEST_MODES.BY_REFERENCE]: {
    [SPEC_VERSIONS.V_1_0]: x509SanDnsAuthorizationRequestParamsVersion1,
  },
  [REQUEST_MODES.BY_VALUE]: {
    [SPEC_VERSIONS.V_1_0]: x509SanDnsAuthorizationRequestVersion1,
  },
};

module.exports = {
  map
};
