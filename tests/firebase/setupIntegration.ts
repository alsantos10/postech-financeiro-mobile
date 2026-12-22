import {
  fetch,
  Headers,
  Request,
  Response,
  FormData,
} from 'undici';

Object.assign(globalThis, {
  fetch,
  Headers,
  Request,
  Response,
  FormData,
});
