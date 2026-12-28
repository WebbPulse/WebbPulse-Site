import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import App from './App';

describe('App', () => {
  it('links every product to its live site', () => {
    render(<App />);
    const products = screen.getByRole('region', { name: 'Products' });
    expect(
      within(products).getByRole('link', { name: /standupless\.dev/ })
    ).toHaveAttribute('href', 'https://standupless.dev');
    expect(
      within(products).getByRole('link', { name: /carmodpicker\.com/ })
    ).toHaveAttribute('href', 'https://www.carmodpicker.com');
  });

  it('describes WebbPulse without naming a person', () => {
    render(<App />);
    const about = screen.getByRole('region', { name: 'About' });
    expect(about).toHaveTextContent(
      'WebbPulse builds and operates its own products and adds new ones as they are ready. It is not yet a registered company.'
    );
    expect(
      within(about).queryByRole('link', { name: /portfolio/ })
    ).not.toBeInTheDocument();
  });

  it('keeps personal names and addresses out of the rendered page', () => {
    const { container } = render(<App />);
    const text = container.textContent;
    const hrefs = Array.from(
      container.querySelectorAll('a'),
      (link) => link.getAttribute('href') ?? ''
    ).join(' ');
    expect(screen.getByRole('contentinfo')).toHaveTextContent('WebbPulse');
    for (const content of [text, hrefs]) {
      expect(content).not.toMatch(/Tyler/i);
      expect(content).not.toMatch(/tyler@/i);
      expect(content).not.toMatch(/founder/i);
    }
  });

  it('offers email as the contact route', () => {
    render(<App />);
    const contact = screen.getByRole('region', { name: 'Contact' });
    expect(
      within(contact).getByRole('link', { name: 'support@webbpulse.com' })
    ).toHaveAttribute('href', 'mailto:support@webbpulse.com');
  });

  it('keeps em dashes out of the copy', () => {
    const { container } = render(<App />);
    expect(container.textContent).not.toMatch(/—/);
  });
});
