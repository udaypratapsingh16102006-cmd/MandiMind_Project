import { ResultsDashboard } from "@/components/ResultsDashboard";
import { getDatasetCatalog, loadNcrRegionalDataset } from "@/lib/datasetLoader.server";

export default function ResultsPage() {
  const dataset = loadNcrRegionalDataset();
  const catalog = getDatasetCatalog();

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
      <ResultsDashboard
        records={dataset.validRecords}
        commodities={dataset.commodities}
        varietiesByCrop={dataset.varietiesByCrop}
        snapshotDate={dataset.snapshotDate}
        datasetCatalog={catalog}
      />
    </div>
  );
}
