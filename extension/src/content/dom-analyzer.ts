import { ElementInfo } from '../shared/types';

export class DOMAnalyzer {
  // Find elements that look like error messages
  public findErrorElements(): ElementInfo[] {
    const selectors = [
      '.error', '.errorMsg', '.alert', '.alert-danger',
      '[role="alert"]', '.text-danger', '.has-error',
      '.slds-theme--error', '.slds-theme_error', // Salesforce
      '.pageError', '.errorMessage', '.form-error'
    ];

    const elements: ElementInfo[] = [];
    
    for (const selector of selectors) {
      const nodes = document.querySelectorAll(selector);
      nodes.forEach(node => {
        if (this.isVisible(node)) {
          elements.push(this.extractElementInfo(node));
        }
      });
    }

    return elements;
  }

  // Find empty required fields
  public findEmptyRequiredFields(): ElementInfo[] {
    const inputs = document.querySelectorAll('input, textarea, select');
    const emptyRequired: ElementInfo[] = [];

    inputs.forEach(input => {
      const isRequired = input.hasAttribute('required') || 
                        input.classList.contains('required') ||
                        input.getAttribute('aria-required') === 'true';
      
      const isEmpty = !(input as HTMLInputElement).value;
      
      if (isRequired && isEmpty && this.isVisible(input)) {
        emptyRequired.push(this.extractElementInfo(input));
      }
    });

    return emptyRequired;
  }

  // Find element by text content
  public findElementByText(text: string): ElementInfo | null {
    // Use a simpler approach without TreeWalker for now
    const allElements = document.querySelectorAll('*');
    
    for (const element of Array.from(allElements)) {
      if (element.textContent?.toLowerCase().includes(text.toLowerCase())) {
        if (this.isVisible(element)) {
          return this.extractElementInfo(element);
        }
      }
    }

    return null;
  }

  // Get best CSS selector for element
  public getSelector(element: Element): string {
    // Try ID first
    if (element.id) {
      return `#${element.id}`;
    }

    // Try data attributes
    for (const attr of element.attributes) {
      if (attr.name.startsWith('data-') && attr.value) {
        return `[${attr.name}="${attr.value}"]`;
      }
    }

    // Try name attribute
    const name = element.getAttribute('name');
    if (name) {
      return `${element.tagName.toLowerCase()}[name="${name}"]`;
    }

    // Build path
    const path: string[] = [];
    let current: Element | null = element;
    
    while (current && current !== document.body) {
      let selector = current.tagName.toLowerCase();
      
      if (current.className) {
        const classes = current.className.split(' ')
          .filter(c => c && !c.includes(' '))
          .slice(0, 2)
          .join('.');
        if (classes) selector += `.${classes}`;
      }
      
      path.unshift(selector);
      current = current.parentElement;
    }

    return path.join(' > ');
  }

  private extractElementInfo(element: Element): ElementInfo {
    const rect = element.getBoundingClientRect();
    const attributes: Record<string, string> = {};
    
    for (const attr of element.attributes) {
      attributes[attr.name] = attr.value;
    }

    return {
      selector: this.getSelector(element),
      tagName: element.tagName.toLowerCase(),
      textContent: element.textContent?.substring(0, 100),
      placeholder: (element as HTMLInputElement).placeholder,
      rect: rect,
      attributes,
      isVisible: this.isVisible(element)
    };
  }

  private isVisible(element: Element): boolean {
    const rect = element.getBoundingClientRect();
    const style = window.getComputedStyle(element);
    
    return rect.width > 0 &&
           rect.height > 0 &&
           style.visibility !== 'hidden' &&
           style.display !== 'none' &&
           style.opacity !== '0';
  }
}