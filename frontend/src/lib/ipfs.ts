
/**
 * Uploads an evidence file through our server-side API.
 * The Pinata JWT stays on the server and is never exposed to browser code.
 */
export async function uploadEvidenceToIPFS(file: File): Promise<string> {
  const formData = new FormData();
  formData.append("file", file);

  const response = await fetch("/api/upload", {
    method: "POST",
    body: formData,
  });

  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.error || "Failed to upload evidence to IPFS.");
  }

  if (typeof result.cid !== "string" || result.cid.trim() === "") {
    throw new Error("The upload API did not return a valid CID.");
  }

  return result.cid;
}

/**
 * Resolves an IPFS CID into a viewable HTTP gateway URL.
 */
export function getIPFSGatewayUrl(cid: string): string {
  const gateway =
    process.env.NEXT_PUBLIC_PINATA_GATEWAY_URL ||
    "https://gateway.pinata.cloud";

  const cleanGateway = gateway.startsWith("http")
    ? gateway
    : `https://${gateway}`;

  return `${cleanGateway.replace(/\/+$/, "")}/ipfs/${cid}`;
}
