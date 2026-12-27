import { FeatureWorkbench } from "@/components/FeatureWorkbench";
import { generateFeatureBundle } from "@/lib/codegen";
import { STARTER_PRESETS } from "@/lib/presets";

export default function HomePage() {
  const initialBundle = generateFeatureBundle(STARTER_PRESETS[0]!.spec);
  return <FeatureWorkbench initialBundle={initialBundle} />;
}
