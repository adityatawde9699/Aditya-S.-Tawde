import React from 'react';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const sendContactMock = vi.fn();
const warmUpMock = vi.fn();

vi.mock('../services/api', () => ({
  sendContact: (...args) => sendContactMock(...args),
  warmUp: (...args) => warmUpMock(...args),
}));

import Contact from '../components/Contact';

let container;
let root;

const setNativeValue = (element, value) => {
  const { set } = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(element), 'value');
  set.call(element, value);
};

const changeValue = async (element, value) => {
  await act(async () => {
    setNativeValue(element, value);
    element.dispatchEvent(new Event('input', { bubbles: true }));
  });
};

const blurField = async (element) => {
  await act(async () => {
    element.dispatchEvent(new FocusEvent('blur', { bubbles: true }));
  });
};

const submitForm = async (form) => {
  await act(async () => {
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await Promise.resolve();
  });
};

beforeEach(() => {
  sendContactMock.mockReset();
  warmUpMock.mockReset();

  class MockIntersectionObserver {
    constructor(callback) {
      this.callback = callback;
    }

    observe = (element) => {
      this.callback([{ isIntersecting: true, target: element }]);
    };

    disconnect = () => {};
    unobserve = () => {};
  }

  window.IntersectionObserver = MockIntersectionObserver;
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => {
    root.unmount();
  });
  container.remove();
});

describe('Contact component', () => {
  it('associates validation messages and focuses the first invalid field', async () => {
    await act(async () => { root.render(<Contact />); });
    await submitForm(container.querySelector('form'));
    const name = container.querySelector('#contact-name');
    expect(name.getAttribute('aria-invalid')).toBe('true');
    expect(name.getAttribute('aria-describedby')).toBe('name-error');
    expect(document.activeElement).toBe(name);
    expect(sendContactMock).not.toHaveBeenCalled();
  });
  it('shows a failed request without clearing the visitor’s message', async () => {
    sendContactMock.mockRejectedValue({ message: 'The service is unavailable.' });
    await act(async () => { root.render(<Contact />); });
    await changeValue(container.querySelector('#contact-name'), 'Aditya');
    await changeValue(container.querySelector('#contact-email'), 'aditya@example.com');
    await changeValue(container.querySelector('#contact-message'), 'A useful engineering question.');
    await submitForm(container.querySelector('form'));
    expect(container.textContent).toContain('The service is unavailable.');
    expect(container.querySelector('#contact-message').value).toBe('A useful engineering question.');
    expect(container.querySelector('[role="status"]').getAttribute('aria-live')).toBe('polite');
  });
  it('shows validation errors for required fields', async () => {
    await act(async () => {
      root.render(<Contact />);
    });

    const form = container.querySelector('form');
    await submitForm(form);

    expect(container.textContent).toContain('Name is required');
    expect(container.textContent).toContain('Email is required');
    expect(container.textContent).toContain('Message is required');
  });

  it('submits valid data and shows success feedback', async () => {
    sendContactMock.mockResolvedValue({ data: { message: 'Message sent successfully!' } });

    await act(async () => {
      root.render(<Contact />);
    });

    const form = container.querySelector('form');
    const firstName = container.querySelector('#contact-name');
    const email = container.querySelector('#contact-email');
    const message = container.querySelector('#contact-message');

    await changeValue(firstName, 'Aditya');
    await blurField(firstName);
    await changeValue(email, 'aditya@example.com');
    await blurField(email);
    await changeValue(message, 'This is a valid portfolio message.');
    await blurField(message);
    await submitForm(form);

    expect(sendContactMock).toHaveBeenCalledWith(expect.objectContaining({
      name: 'Aditya',
      email: 'aditya@example.com',
      message: 'This is a valid portfolio message.',
      website: '',
      elapsed_ms: expect.any(Number),
    }));
    expect(container.textContent).toContain('Message sent successfully!');
  });

  it('hides the honeypot field from people and keyboard users', async () => {
    await act(async () => { root.render(<Contact />); });
    const trap = container.querySelector('#contact-website');
    expect(trap).not.toBeNull();
    expect(trap.tabIndex).toBe(-1);
    expect(trap.getAttribute('autocomplete')).toBe('off');
    expect(trap.parentElement.getAttribute('aria-hidden')).toBe('true');
  });

  it('wakes the backend when the form comes into view', async () => {
    await act(async () => { root.render(<Contact />); });
    expect(warmUpMock).toHaveBeenCalled();
  });

  it('tells the visitor when a slow server is waking up', async () => {
    vi.useFakeTimers();
    try {
      let resolve;
      sendContactMock.mockReturnValue(new Promise(r => { resolve = r; }));
      await act(async () => { root.render(<Contact />); });
      await changeValue(container.querySelector('#contact-name'), 'Aditya');
      await changeValue(container.querySelector('#contact-email'), 'aditya@example.com');
      await changeValue(container.querySelector('#contact-message'), 'This is a valid portfolio message.');
      await submitForm(container.querySelector('form'));
      expect(container.textContent).not.toContain('waking up');
      await act(async () => { vi.advanceTimersByTime(5000); });
      expect(container.textContent).toContain('waking up');
      await act(async () => { resolve({ data: { message: 'Message sent successfully!' } }); });
      expect(container.textContent).not.toContain('waking up');
      expect(container.textContent).toContain('Message sent successfully!');
    } finally {
      vi.useRealTimers();
    }
  });
});
