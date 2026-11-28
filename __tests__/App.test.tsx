/**
 * @format
 */

import { Text } from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import App from '../App';
import { ko } from '../src/strings/ko';

test('홈 화면이 내장 콘텐츠로 그려진다', async () => {
  let renderer: ReactTestRenderer.ReactTestRenderer | undefined;
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(<App />);
  });

  const texts = renderer!.root
    .findAllByType(Text)
    .map(t => [t.props.children].flat().join(''));
  expect(texts).toContain(ko.appName);
  expect(texts).toContain(ko.home.categoriesTitle);

  await ReactTestRenderer.act(async () => {
    renderer!.unmount();
  });
});
