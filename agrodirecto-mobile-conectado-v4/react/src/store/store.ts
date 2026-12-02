import { createStore, applyMiddleware } from 'redux';
import { thunk } from 'redux-thunk';
import { rootReducer } from './rootReducer';
import type { RootState } from './rootReducer';

// Store global con soporte para acciones asíncronas.
export const store = createStore(
  rootReducer,
  undefined,
  applyMiddleware(thunk)
);

export type AppDispatch = typeof store.dispatch;
export type { RootState };