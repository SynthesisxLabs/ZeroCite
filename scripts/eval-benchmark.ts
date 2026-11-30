import fs from "node:fs";
import path from "node:path";
import { runQuantitativeBenchmark } from "../src/lib/geo/benchmark";

function main() {
  const report = runQuantitativeBenchmark();
  const outDir = path.join(process.cwd(), "benchmarks");
  fs.mkdirSync(outDir, { recursive: true });
  const outPath = path.join(outDir, "latest-report.json");
  fs.writeFileSync(outPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");

  console.log("=== ZeroCite Quantitative GEO Benchmark ===");
  console.log(
    `Corpus: ${report.corpusStats.pageCases} pages (${report.corpusStats.intentsCovered} intents x ${report.corpusStats.regionsCovered} regions) + ${report.corpusStats.chatGoldCases} ChatGPT entity cases`,
  );
  console.log(
    `Parser Extraction -> Precision: ${report.parserEvaluation.precision} | Recall: ${report.parserEvaluation.recall} | F1: ${report.parserEvaluation.f1} | Sentiment Acc: ${report.parserEvaluation.sentimentAccuracy}`,
  );
  console.log(
    `Predictive CiteScore -> AUROC: ${report.predictiveMetrics.auroc} | Spearman rho(PAWC): ${report.predictiveMetrics.spearmanRho} | NDCG@2: ${report.predictiveMetrics.ndcgAt2} | Brier: ${report.predictiveMetrics.brierScore} | ECE: ${report.predictiveMetrics.ece}`,
  );
  console.log(
    `Score Separation -> AI Cited: ${report.predictiveMetrics.meanCitedCiteScore}/100 vs Uncited: ${report.predictiveMetrics.meanUncitedCiteScore}/100 (+${report.predictiveMetrics.citeScoreSeparation})`,
  );
  console.log(
    `Counterfactual Patch Uplift (n=${report.counterfactualUplift.sampleCount}) -> ${report.counterfactualUplift.meanPreCiteScore} -> ${report.counterfactualUplift.meanPostCiteScore}/100 (+${report.counterfactualUplift.meanDeltaCiteScore}, 95% CI [${report.counterfactualUplift.ci95Low}, ${report.counterfactualUplift.ci95High}], Wilcoxon p=${report.counterfactualUplift.wilcoxonPValue})`,
  );
  console.log(`Saved full JSON report -> ${outPath}`);
}

main();
