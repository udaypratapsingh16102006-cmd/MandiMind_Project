import { DATASET_METADATA } from "@/data/mandiSampleData";
import { compareMandis } from "@/lib/calculator";
import { loadNcrRegionalDataset } from "@/lib/datasetLoader.server";
import { getDefaultFarmerInputs } from "@/lib/storage";
import { LandingContent } from "@/components/LandingContent";

export default function LandingPage() {
  const dataset = loadNcrRegionalDataset();
  const previewInputs = getDefaultFarmerInputs();
  const previewComparison = compareMandis(previewInputs, dataset.validRecords, {
    referenceDate: dataset.snapshotDate || DATASET_METADATA.lastUpdated,
  });

  return (
    <LandingContent
      snapshotDate={dataset.snapshotDate || DATASET_METADATA.lastUpdated}
      validRecordCount={dataset.validRecords.length}
      commodityCount={dataset.commodities.length}
      previewInputs={previewInputs}
      winner={previewComparison.recommended}
      highestSticker={previewComparison.highestModal}
    />
  );
}
