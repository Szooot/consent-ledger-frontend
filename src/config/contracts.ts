import ConsentManagerABI from "@/lib/abis/consent-manager";
import DatasetRegistryABI from "@/lib/abis/dataset-registry";
import UsageLogABI from "@/lib/abis/usage-log";
import { env } from "./env";

export const datasetRegistry = {
  address: env.contracts.datasetRegistry,
  abi: DatasetRegistryABI,
} as const;

export const consentManager = {
  address: env.contracts.consentManager,
  abi: ConsentManagerABI,
} as const;

export const usageLog = {
  address: env.contracts.usageLog,
  abi: UsageLogABI,
} as const;
