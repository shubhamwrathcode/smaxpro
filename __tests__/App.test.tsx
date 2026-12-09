import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import App from '../App';

test('shows the sign-in screen when there is no session', async () => {
  global.fetch = jest.fn(() => Promise.reject(new Error('offline'))) as unknown as typeof fetch;

  let tree: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(<App />);
    await Promise.resolve();
    await Promise.resolve();
  });

  const json = JSON.stringify(tree!.toJSON());
  await ReactTestRenderer.act(async () => {
    tree!.unmount();
  });
  expect(json).toContain('Welcome back');
  expect(json).toContain('Sign in');
});
