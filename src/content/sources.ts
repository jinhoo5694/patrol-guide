import type { Spec } from '../specs/NativePatrolActivation';
import type { ContentBundle, ContentManifest, ContentSnapshot } from './types';

/**
 * 암호화된 콘텐츠 묶음(content.pack)에서 글을 읽습니다.
 * 묶음은 `npm run quarter`가 dist/content/ 를 잠가 만들고, 안드로이드 빌드가 앱에 넣습니다.
 * 앱의 JS에는 콘텐츠가 들어가지 않습니다. dist/content/ 를 require하지 마세요.
 */
export async function loadContent(
  module: Pick<Spec, 'readText'>,
): Promise<ContentSnapshot> {
  const [content, manifest] = await Promise.all([
    module.readText('content.json'),
    module.readText('manifest.json'),
  ]);
  return {
    bundle: JSON.parse(content) as ContentBundle,
    manifest: JSON.parse(manifest) as ContentManifest,
  };
}
