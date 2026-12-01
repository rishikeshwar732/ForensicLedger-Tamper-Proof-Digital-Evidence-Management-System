
import { NextResponse } from "next/server";
import { PinataSDK } from "pinata-web3";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const jwt = process.env.PINATA_JWT;
    const gateway = process.env.PINATA_GATEWAY_URL;

    if (!jwt) {
      return NextResponse.json(
        { error: "Pinata credentials are not configured on the server." },
        { status: 500 }
      );
    }

    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Please provide a file to upload." },
        { status: 400 }
      );
    }

    const pinata = new PinataSDK({
      pinataJwt: jwt,
      ...(gateway ? { pinataGateway: gateway } : {}),
    });

    const result = await pinata.upload.file(file);
    const cid = (result as { IpfsHash?: string; cid?: string }).cid
      ?? (result as { IpfsHash?: string }).IpfsHash;

    if (!cid) {
      return NextResponse.json(
        { error: "Pinata did not return a CID." },
        { status: 502 }
      );
    }

    return NextResponse.json({ cid });
  } catch (error) {
    console.error("Pinata upload failed:", error);

    return NextResponse.json(
      { error: "Evidence upload failed." },
      { status: 500 }
    );
  }
}
