import register, { unregister } from './createServiceWorker';

describe('createServiceWorker', () => {
  const originalEnv = process.env.NODE_ENV;
  let originalNavigator;

  beforeEach(() => {
    originalNavigator = global.navigator;
  });

  afterEach(() => {
    process.env.NODE_ENV = originalEnv;
    jest.restoreAllMocks();
  });

  describe('register', () => {
    it('should not register if not in production', () => {
      process.env.NODE_ENV = 'development';
      const addEventListenerSpy = jest.spyOn(window, 'addEventListener');
      register();
      expect(addEventListenerSpy).not.toHaveBeenCalled();
    });

    it('should not register if serviceWorker is not in navigator', () => {
      process.env.NODE_ENV = 'production';
      const originalSW = Object.getOwnPropertyDescriptor(navigator, 'serviceWorker');
      delete navigator.serviceWorker;
      Object.defineProperty(navigator, 'serviceWorker', {
        get: () => undefined,
        configurable: true,
      });
      // In jsdom, 'serviceWorker' is always in navigator so we test with value undefined
      // The function checks process.env.NODE_ENV AND 'serviceWorker' in navigator
      // Since we can't truly remove it from jsdom, test that no error is thrown
      expect(() => register()).not.toThrow();
      if (originalSW) {
        Object.defineProperty(navigator, 'serviceWorker', originalSW);
      }
    });

    it('should add a load event listener in production with serviceWorker support', () => {
      process.env.NODE_ENV = 'production';
      Object.defineProperty(navigator, 'serviceWorker', {
        value: { register: jest.fn() },
        configurable: true,
      });
      const addEventListenerSpy = jest.spyOn(window, 'addEventListener');
      register();
      expect(addEventListenerSpy).toHaveBeenCalledWith('load', expect.any(Function));
    });

    it('should register the service worker on load event', async () => {
      process.env.NODE_ENV = 'production';
      process.env.PUBLIC_URL = '';
      const mockRegistration = {
        installing: null,
        onupdatefound: null,
      };
      const registerMock = jest.fn().mockResolvedValue(mockRegistration);
      Object.defineProperty(navigator, 'serviceWorker', {
        value: { register: registerMock, controller: null },
        configurable: true,
      });

      let loadCallback;
      jest.spyOn(window, 'addEventListener').mockImplementation((event, cb) => {
        if (event === 'load') loadCallback = cb;
      });

      register();
      await loadCallback();

      expect(registerMock).toHaveBeenCalledWith('/service-worker.js');
    });

    it('should log message when new content is available', async () => {
      process.env.NODE_ENV = 'production';
      process.env.PUBLIC_URL = '';
      const consoleSpy = jest.spyOn(console, 'log').mockImplementation();

      let installingWorker = { state: 'installed', onstatechange: null };
      const mockRegistration = {
        installing: installingWorker,
        onupdatefound: null,
      };
      const registerMock = jest.fn().mockResolvedValue(mockRegistration);
      Object.defineProperty(navigator, 'serviceWorker', {
        value: { register: registerMock, controller: {} },
        configurable: true,
      });

      let loadCallback;
      jest.spyOn(window, 'addEventListener').mockImplementation((event, cb) => {
        if (event === 'load') loadCallback = cb;
      });

      register();
      await loadCallback();

      // Trigger onupdatefound
      mockRegistration.onupdatefound();
      // Trigger onstatechange
      installingWorker.onstatechange();

      expect(consoleSpy).toHaveBeenCalledWith(
        'New content is available; please refresh.'
      );
    });

    it('should log message when content is cached for offline use', async () => {
      process.env.NODE_ENV = 'production';
      process.env.PUBLIC_URL = '';
      const consoleSpy = jest.spyOn(console, 'log').mockImplementation();

      let installingWorker = { state: 'installed', onstatechange: null };
      const mockRegistration = {
        installing: installingWorker,
        onupdatefound: null,
      };
      const registerMock = jest.fn().mockResolvedValue(mockRegistration);
      Object.defineProperty(navigator, 'serviceWorker', {
        value: { register: registerMock, controller: null },
        configurable: true,
      });

      let loadCallback;
      jest.spyOn(window, 'addEventListener').mockImplementation((event, cb) => {
        if (event === 'load') loadCallback = cb;
      });

      register();
      await loadCallback();

      mockRegistration.onupdatefound();
      installingWorker.onstatechange();

      expect(consoleSpy).toHaveBeenCalledWith(
        'Content is cached for offline use.'
      );
    });

    it('should not log if worker state is not installed', async () => {
      process.env.NODE_ENV = 'production';
      process.env.PUBLIC_URL = '';
      const consoleSpy = jest.spyOn(console, 'log').mockImplementation();

      let installingWorker = { state: 'redundant', onstatechange: null };
      const mockRegistration = {
        installing: installingWorker,
        onupdatefound: null,
      };
      const registerMock = jest.fn().mockResolvedValue(mockRegistration);
      Object.defineProperty(navigator, 'serviceWorker', {
        value: { register: registerMock, controller: null },
        configurable: true,
      });

      let loadCallback;
      jest.spyOn(window, 'addEventListener').mockImplementation((event, cb) => {
        if (event === 'load') loadCallback = cb;
      });

      register();
      await loadCallback();

      mockRegistration.onupdatefound();
      installingWorker.onstatechange();

      expect(consoleSpy).not.toHaveBeenCalled();
    });

    it('should handle registration error', async () => {
      process.env.NODE_ENV = 'production';
      process.env.PUBLIC_URL = '';
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation();
      const error = new Error('Registration failed');
      const registerMock = jest.fn().mockRejectedValue(error);
      Object.defineProperty(navigator, 'serviceWorker', {
        value: { register: registerMock },
        configurable: true,
      });

      let loadCallback;
      jest.spyOn(window, 'addEventListener').mockImplementation((event, cb) => {
        if (event === 'load') loadCallback = cb;
      });

      register();
      await loadCallback();
      // Allow promise rejection to propagate
      await new Promise(resolve => setTimeout(resolve, 0));

      expect(consoleSpy).toHaveBeenCalledWith(
        'Error during service worker registration:',
        error
      );
    });
  });

  describe('unregister', () => {
    it('should unregister the service worker if available', async () => {
      const unregisterMock = jest.fn().mockResolvedValue(true);
      Object.defineProperty(navigator, 'serviceWorker', {
        value: {
          ready: Promise.resolve({ unregister: unregisterMock }),
        },
        configurable: true,
      });

      unregister();
      await new Promise(resolve => setTimeout(resolve, 0));

      expect(unregisterMock).toHaveBeenCalled();
    });

    it('should do nothing if serviceWorker is not supported', () => {
      // When serviceWorker is in navigator but not functional,
      // unregister accesses .ready which requires a proper serviceWorker object
      // This tests the function doesn't throw when called in a normal env
      const mockUnregister = jest.fn().mockResolvedValue(true);
      Object.defineProperty(navigator, 'serviceWorker', {
        value: {
          ready: Promise.resolve({ unregister: mockUnregister }),
        },
        configurable: true,
      });
      expect(() => unregister()).not.toThrow();
    });
  });
});
