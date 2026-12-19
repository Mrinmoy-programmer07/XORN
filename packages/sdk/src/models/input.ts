import { z } from "zod";
// Lightweight address SHAPE validation. Backend SDK checksum/identity validation is authoritative.
export const publicAccountSchema = z.string().regex(/^G[A-Z2-7]{55}$/);
// Official native Testnet SAC, independently derived/verified by backend on each supported build/simulation.
export const nativeContractId = () =>
  "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC";
