import '@testing-library/jest-dom/vitest';
import { afterEach } from 'vitest';
import { cleanup, configure } from '@testing-library/react';

// Pages are lazy-loaded; on a slower machine the first render can take longer than the 1s default.
configure({ asyncUtilTimeout: 5000 });

afterEach(() => cleanup());
