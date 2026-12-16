import { FarmerInputForm } from "@/components/FarmerInputForm";
import { loadNcrRegionalDataset } from "@/lib/datasetLoader.server";

export default function FarmerInputPage() {
  const dataset = loadNcrRegionalDataset();

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
      <FarmerInputForm
        records={dataset.validRecords}
        commodities={dataset.commodities}
        varietiesByCrop={dataset.varietiesByCrop}
        snapshotDate={dataset.snapshotDate}
      />
    </div>
  );
}
