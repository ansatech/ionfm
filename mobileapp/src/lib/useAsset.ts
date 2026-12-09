import { useLocalSearchParams } from 'expo-router';

import { useVisit } from './useVisit';

export function useAsset() {
  const { assetId } = useLocalSearchParams<{ assetId: string }>();
  const r = useVisit();
  const ja = r.v?.job.jobAssets?.find((a) => a.assetId === Number(assetId));
  return { ...r, ja };
}
