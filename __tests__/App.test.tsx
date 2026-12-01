/**
 * @format
 */

import { Text } from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import App from '../App';
import { ko } from '../src/strings/ko';

test('홈 화면이 내장 콘텐츠(분야·유형 4개)로 그려진다', async () => {
  let renderer: ReactTestRenderer.ReactTestRenderer | undefined;
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(<App />);
  });

  const texts = renderer!.root.findAllByType(Text).map(t =>
    [t.props.children]
      .flat()
      .join('')
      .replace(/\u2060/g, ''),
  );
  const content = require('../dist/content/content.json');
  const domain = content.domains[0];
  expect(texts).toContain(domain.title);
  expect(texts).toContain(ko.home.typesTitle);
  for (const crime of domain.crimes) {
    expect(texts).toContain(crime.label);
  }

  await ReactTestRenderer.act(async () => {
    renderer!.unmount();
  });
});
