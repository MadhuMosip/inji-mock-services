import * as cbor from "cbor-x";
import { deflateSync, inflateSync } from "node:zlib";
import { ISSUER } from "../issuer-profile.js";
import { encodeCbor, signCoseSign1 } from "./cose-sign.js";
import { getIssuerCredential } from "./issuer-cert.js";

// List 1 is bits = 2, so a credential can be valid, revoked, or suspended.
// Bits are packed from the least significant bit.
const STATUS_LISTS = {
  "1": { bits: 2, values: [0, 1, 2, 0] },
  "2": { bits: 2, values: [0, 1, 2, 0], invalidCwt: true },
};

// Real status-list values only (bits=2): 0 valid, 1 revoked, 2 suspended.
export const MDOC_STATUSES = {
  valid: { idx: 0, documentNumber: "MDL-VALID" },
  revoked: { idx: 1, documentNumber: "MDL-REVOKED" },
  suspended: { idx: 2, documentNumber: "MDL-SUSPENDED" },
};

// Mock issuance profiles for QR/catalog. "expired" is NOT a status-list state —
// it still points at a VALID list index (3 → value 0) and marks the mdoc
// validityInfo as already expired so callers can test soft-expiry separately.
export const MDOC_ISSUE_PROFILES = {
  ...MDOC_STATUSES,
  expired: {
    idx: 3,
    documentNumber: "MDL-EXPIRED",
    credentialExpired: true,
  },
  "invalid-cwt": {
    idx: 0,
    documentNumber: "MDL-INVALID-CWT",
    listId: "2",
    invalidCwt: true,
  },
};

export const MDOC_STATUS_OPTIONS = new Set(Object.keys(MDOC_ISSUE_PROFILES));

// Catalog config ids → issuance profile. MdocVerifiableCredential stays the
// valid card so the existing issuer selection still downloads a storable credential.
export const MDOC_CONFIG_STATUS = {
  MdocVerifiableCredential: "valid",
  MdocRevokedVerifiableCredential: "revoked",
  MdocSuspendedVerifiableCredential: "suspended",
  MdocExpiredVerifiableCredential: "expired",
  MdocStatusListInvalidCredential: "invalid-cwt",
};

export function resolveMdocStatus(value) {
  return MDOC_ISSUE_PROFILES[value] ? value : "valid";
}

export function statusForMdocRequest(configId, tokenStatus) {
  if (configId && configId !== "MdocVerifiableCredential" && MDOC_CONFIG_STATUS[configId]) {
    return MDOC_CONFIG_STATUS[configId];
  }
  if (tokenStatus) return resolveMdocStatus(tokenStatus);
  return MDOC_CONFIG_STATUS[configId] || "valid";
}

export function statusListUri(id = "1") {
  return `${ISSUER}/statuslists/${id}`;
}

export function resolveIssuedMdocStatus(configId, tokenStatus) {
  const status = statusForMdocRequest(configId, tokenStatus);
  const profile = MDOC_ISSUE_PROFILES[status];
  return { ...profile, listId: profile.listId || "1" };
}

export function buildStatusBits(values = STATUS_LISTS["1"].values, bits = STATUS_LISTS["1"].bits) {
  const bytes = Buffer.alloc(Math.ceil((values.length * bits) / 8));
  values.forEach((value, index) => {
    const bitIndex = index * bits;
    const byteIndex = Math.floor(bitIndex / 8);
    const shift = bitIndex % 8;
    bytes[byteIndex] |= (value & ((1 << bits) - 1)) << shift;
  });
  return bytes;
}

export function createStatusListCwt(uri = statusListUri(), bits = STATUS_LISTS["1"].bits, values = STATUS_LISTS["1"].values) {
  const { privateKey, certificateDer } = getIssuerCredential();
  const issuedAt = Math.floor(Date.now() / 1000) - 5;
  const claims = new Map([
    [2, uri],
    [6, issuedAt],
    [4, issuedAt + 24 * 60 * 60],
    [65534, 3600],
    [65533, new Map([
      ["bits", bits],
      ["lst", deflateSync(buildStatusBits(values, bits))],
    ])],
  ]);

  // x5chain (33) is a single certificate byte string in the unprotected header.
  // The protected header carries alg and typ.
  const sign1 = signCoseSign1({
    protectedHeader: new Map([
      [1, -7],
      [16, "application/statuslist+cwt"],
    ]),
    unprotectedHeader: new Map([[33, certificateDer]]),
    payload: encodeCbor(claims),
    privateKey,
  });

  return encodeCbor(new cbor.Tag(sign1, 18));
}

export function readStatusBit(listBytes, index, bits = STATUS_LISTS["1"].bits) {
  const inflated = inflateSync(listBytes);
  const bitIndex = index * bits;
  const byteIndex = Math.floor(bitIndex / 8);
  const shift = bitIndex % 8;
  return (inflated[byteIndex] >> shift) & ((1 << bits) - 1);
}

const STATUS_VALUE = { valid: 0, revoked: 1, suspended: 2 };
const STATUS_NAME = { 0: "valid", 1: "revoked", 2: "suspended" };

export function updateStatusListHandler(req, res) {
  const configurationId = req.params.id;
  const profileName = MDOC_CONFIG_STATUS[configurationId];
  if (!profileName) {
    return res.status(404).json({
      error: "not_found",
      error_description: `Unknown credential configuration id: ${configurationId}`,
    });
  }

  const profile = MDOC_ISSUE_PROFILES[profileName];
  const listId = profile.listId || "1";
  const list = STATUS_LISTS[listId];
  const index = profile.idx;
  const status = req.body?.status;
  const canUseInvalidCwt = Boolean(profile.invalidCwt) || Object.prototype.hasOwnProperty.call(list, "invalidCwt");

  if (canUseInvalidCwt && status === "invalid") {
    list.invalidCwt = true;
    return res.json({
      id: configurationId,
      status: "invalid",
    });
  }

  const value = STATUS_VALUE[status];
  if (value === undefined) {
    return res.status(400).json({
      error: "invalid_request",
      error_description: canUseInvalidCwt
        ? "Request body must be {\"status\":\"valid\"|\"revoked\"|\"suspended\"|\"invalid\"}"
        : "Request body must be {\"status\":\"valid\"|\"revoked\"|\"suspended\"}",
    });
  }

  if (canUseInvalidCwt) list.invalidCwt = false;
  list.values[index] = value;
  return res.json({
    id: configurationId,
    status: STATUS_NAME[value],
  });
}

export function statusListHandler(req, res) {
  const list = STATUS_LISTS[req.params.id];
  if (!list) {
    return res.status(404).type("text/plain").send("Unknown status list");
  }

  const uri = statusListUri(req.params.id);
  const token = Buffer.from(createStatusListCwt(uri, list.bits, list.values));
  if (list.invalidCwt) {
    token[token.length - 1] ^= 0xff;
  }
  console.log(
    `Serving mDoc status list CWT at ${uri} bits=${list.bits} (${token.length} bytes)${
      list.invalidCwt ? " cwt=invalid" : ""
    }`,
  );
  res.status(200);
  res.setHeader("Content-Type", "application/statuslist+cwt");
  res.setHeader("Cache-Control", "no-store");
  return res.end(token);
}
