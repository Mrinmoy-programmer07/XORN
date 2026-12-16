import { Networks } from "@stellar/stellar-sdk/base";
import type { WalletNetwork } from "./types";
export function isWalletTestnet(network: WalletNetwork) {
  return network.passphrase === Networks.TESTNET;
}
