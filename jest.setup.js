/* eslint-env jest */
jest.mock('react-native-safe-area-context', () => {
  const React = require('react');
  const inset = { top: 0, right: 0, bottom: 0, left: 0 };
  const frame = { x: 0, y: 0, width: 390, height: 844 };
  const SafeAreaInsetsContext = React.createContext(inset);
  const SafeAreaFrameContext = React.createContext(frame);
  const SafeAreaProvider = ({ children }) =>
    React.createElement(
      SafeAreaFrameContext.Provider,
      { value: frame },
      React.createElement(SafeAreaInsetsContext.Provider, { value: inset }, children),
    );
  return {
    __esModule: true,
    SafeAreaProvider,
    SafeAreaView: SafeAreaProvider,
    SafeAreaInsetsContext,
    SafeAreaFrameContext,
    useSafeAreaInsets: () => inset,
    useSafeAreaFrame: () => frame,
    initialWindowMetrics: { insets: inset, frame },
  };
});

jest.mock('lucide-react-native', () => {
  const React = require('react');
  const { View } = require('react-native');
  const Icon = props => React.createElement(View, props);
  return new Proxy(
    { __esModule: true },
    { get: (target, prop) => (prop in target ? target[prop] : Icon) },
  );
});

jest.mock('react-native-svg', () => {
  const React = require('react');
  const { View } = require('react-native');
  const Mock = ({ children, ...props }) => React.createElement(View, props, children);
  return {
    __esModule: true,
    default: Mock,
    Svg: Mock,
    Circle: Mock,
    Defs: Mock,
    Line: Mock,
    Path: Mock,
    RadialGradient: Mock,
    LinearGradient: Mock,
    Stop: Mock,
    Rect: Mock,
    Text: Mock,
  };
});
