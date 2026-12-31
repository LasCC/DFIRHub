import { Database } from "lucide-react";

import carbonBlack from "@/assets/converter/carbon-black.ico?url";
import cortex from "@/assets/converter/cortex-xdr.svg?url";
import crowdstrike from "@/assets/converter/crowdstrike.svg?url";
import datadog from "@/assets/converter/datadog.svg?url";
import elastic from "@/assets/converter/elastic.svg?url";
import google from "@/assets/converter/google-cloud.svg?url";
import azure from "@/assets/converter/microsoft-azure.svg?url";
import defender from "@/assets/converter/microsoft-defender.svg?url";
import sentinel from "@/assets/converter/microsoft-sentinel.svg?url";
import opensearch from "@/assets/converter/opensearch.svg?url";
import rapid7 from "@/assets/converter/rapid7.svg?url";
import sentinelone from "@/assets/converter/sentinelone.svg?url";
import sumoLogic from "@/assets/converter/sumo-logic.png?url";

const marks: Record<string, string> = {
  carbon_black: carbonBlack,
  cortex_xdr: cortex,
  datadog,
  insight_idr: rapid7,
  microsoft_defender: defender,
  microsoft_sentinel: sentinel,
  eql: elastic,
  esql: elastic,
  kusto: azure,
  log_scale: crowdstrike,
  lucene: elastic,
  open_search_ppl: opensearch,
  opensearch_lucene: opensearch,
  secops: google,
  sentinel_one_pq: sentinelone,
  sumologic_cse: sumoLogic,
};

export const TargetIcon = ({ id }: { id: string }) => {
  if (id === "splunk" || id === "splunk_spl2") {
    return (
      <svg
        aria-hidden="true"
        className="converter-splunk"
        fill="currentColor"
        height="16"
        viewBox="20.7 10.1 3.7 3.7"
        width="16"
      >
        <path d="m23.348 11.911-2.241-1.091v-.65L24 11.621v.593l-2.893 1.438v-.636z" />
      </svg>
    );
  }
  return marks[id] ? (
    <img
      alt=""
      className={`size-4 rounded-[3px] object-contain dark:brightness-125${id === "datadog" ? " bg-white p-px" : ""}`}
      height={16}
      loading="lazy"
      src={marks[id]}
      width={16}
    />
  ) : (
    <Database aria-hidden="true" size={16} />
  );
};
