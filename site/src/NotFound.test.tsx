import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import NotFound from './NotFound';

describe('NotFound', () => {
  it('says the page was not found', () => {
    render(<NotFound />);
    expect(
      screen.getByRole('heading', { level: 1, name: 'Page not found' })
    ).toBeInTheDocument();
  });

  it('links back to the home page', () => {
    render(<NotFound />);
    expect(
      screen.getByRole('link', { name: /Go to the WebbPulse home page/ })
    ).toHaveAttribute('href', '/');
  });

  it('points the section links at the landing page', () => {
    render(<NotFound />);
    const nav = screen.getByRole('navigation', { name: 'Sections' });
    expect(within(nav).getByRole('link', { name: 'Products' })).toHaveAttribute(
      'href',
      '/#products'
    );
  });

  it('keeps em dashes out of the copy', () => {
    const { container } = render(<NotFound />);
    expect(container.textContent).not.toMatch(/—/);
  });
});
