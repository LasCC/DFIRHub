export const SIGMA_RULES_DIRECTORY = "sigma-rules";
export const SIGMA_RULES_INDEX_FILE = "index.json";
export const SIGMA_RULES_DATA_FILE = "rules.json";
export const SIGMA_RULES_META_FILE = "meta.json";
export const SIGMA_RULES_VALIDATORS_DIRECTORY = "validators";

export const SIGMA_RULES_BASE_PATH = `/${SIGMA_RULES_DIRECTORY}`;
export const SIGMA_RULES_INDEX_PATH = `${SIGMA_RULES_BASE_PATH}/${SIGMA_RULES_INDEX_FILE}`;
export const SIGMA_RULES_DATA_PATH = `${SIGMA_RULES_BASE_PATH}/${SIGMA_RULES_DATA_FILE}`;
export const SIGMA_RULES_VALIDATORS_PATH = `${SIGMA_RULES_BASE_PATH}/${SIGMA_RULES_VALIDATORS_DIRECTORY}`;

export const SIGMAHQ_VALIDATOR_DATA_MODULES = {
  data_taxonomy: "sigmahq_taxonomy.json",
  data_windows_eventid: "sigmahq_windows_eventid.json",
  data_windows_provider: "sigmahq_windows_provider.json",
} as const;
