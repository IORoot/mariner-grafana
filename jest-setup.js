// Jest setup provided by Grafana scaffolding
import './.config/jest-setup';

// The scaffold adds these for React 19. Under Grafana 12's React 18 its scheduler does not need them,
// and an open port stops Jest from ever exiting.
delete global.MessageChannel;
delete global.MessagePort;

// jsdom has no layout to observe.
global.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
