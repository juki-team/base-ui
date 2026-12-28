import { useCallback, useEffect, useState } from 'react';
import { QueryParamKey } from '../../../enums';
import { cloneURLSearchParams } from '../../../settings/AppRoutes';
import { useRouterStore } from '../../../stores/router/useRouterStore';
import { getHref, isBrowser } from '../../helpers';
import type {
  AppendSearchParamsType,
  DeleteSearchParamsType,
  Href,
  RouterContextInterface,
  RouterFn,
  SetSearchParamsType,
} from '../../types';
import { JukiRouterInitializerProps } from './types';

// params that only open or close a modal: the server render doesn't depend on them
const CLIENT_ONLY_PARAMS = new Set<string>([ QueryParamKey.SIGN_IN, QueryParamKey.SIGN_UP ]);

type SearchParamEntry = { name: string, value?: string | string[] };

const toArray = <T, >(value: T | T[]): T[] => Array.isArray(value) ? value : [ value ];

const isClientOnly = (entries: SearchParamEntry | SearchParamEntry[]) => (
  isBrowser() && toArray(entries).every(({ name }) => CLIENT_ONLY_PARAMS.has(name))
);

// Changes the URL without a navigation, so a modal doesn't wait for the server (Next syncs its useSearchParams with the
// history API). It reads the current URL, not the state, so two calls in a row don't overwrite each other.
const updateUrlSearchParams = (update: (searchParams: URLSearchParams) => void, replace?: boolean) => {
  const { pathname, search, hash } = window.location;
  const searchParams = new URLSearchParams(search);
  const previous = searchParams.toString();
  update(searchParams);
  const current = searchParams.toString();
  if (current === previous) {
    return;
  }
  const url = `${pathname}${current ? `?${current}` : ''}${hash}`;
  if (replace) {
    window.history.replaceState(null, '', url);
  } else {
    window.history.pushState(null, '', url);
  }
};

export const JukiRouterInitializer = (props: JukiRouterInitializerProps) => {
  
  const { routeParams, pushRoute, replaceRoute, reloadRoute, pathname, isLoadingRoute, ...router } = props;
  
  const [ _searchParams, _setSearchParams ] = useState<URLSearchParams>(new URLSearchParams(''));
  
  const updateSearchParams = useCallback((newSearchParams: URLSearchParams) => {
    const newSearchParamsSorted = cloneURLSearchParams(newSearchParams);
    const searchParamsSorted = cloneURLSearchParams(_searchParams);
    newSearchParams.sort();
    searchParamsSorted.sort();
    if (newSearchParamsSorted.toString() !== searchParamsSorted.toString()) {
      _setSearchParams(newSearchParams);
    }
  }, [ _searchParams ]);
  
  const appendSearchParams: AppendSearchParamsType = useCallback((entries) => {
    const newSearchParams = cloneURLSearchParams(_searchParams);
    for (const { name, value } of (Array.isArray(entries) ? entries : [ entries ])) {
      newSearchParams.append(name, value);
    }
    updateSearchParams(newSearchParams);
  }, [ _searchParams, updateSearchParams ]);
  
  const deleteSearchParams: DeleteSearchParamsType = useCallback((entries) => {
    const newSearchParams = cloneURLSearchParams(_searchParams);
    for (const { name, value } of (Array.isArray(entries) ? entries : [ entries ])) {
      const values = newSearchParams.getAll(name);
      newSearchParams.delete(name);
      if (value !== undefined) {
        for (const v of values) {
          if (v !== value) {
            newSearchParams.append(name, v);
          }
        }
      }
    }
    updateSearchParams(newSearchParams);
  }, [ _searchParams, updateSearchParams ]);
  
  const setSearchParams: SetSearchParamsType = useCallback((entries) => {
    const newSearchParams = cloneURLSearchParams(_searchParams);
    for (const { name, value } of (Array.isArray(entries) ? entries : [ entries ])) {
      newSearchParams.delete(name);
      let values = [];
      if (typeof value === 'string') {
        values.push(value);
      } else {
        values = value;
      }
      for (const value of values) {
        newSearchParams.append(name, value);
      }
    }
    updateSearchParams(newSearchParams);
  }, [ _searchParams, updateSearchParams ]);
  
  const [ loaderCounter, setLoaderCounter ] = useState(0);
  
  const _push = useCallback(async (href: Href) => {
    setLoaderCounter(prevState => prevState + 1);
    const result = await pushRoute(getHref(href).path);
    setLoaderCounter(prevState => prevState - 1);
    return result;
  }, [ pushRoute ]);
  
  const replace = useCallback(async (href: Href) => {
    setLoaderCounter(prevState => prevState + 1);
    const result = await replaceRoute(getHref(href).path);
    setLoaderCounter(prevState => prevState - 1);
    return result;
  }, [ replaceRoute ]);
  
  const reload = useCallback(async () => {
    setLoaderCounter(prevState => prevState + 1);
    const result = await reloadRoute();
    setLoaderCounter(prevState => prevState - 1);
    return result;
  }, [ reloadRoute ]);
  
  const push: RouterFn<Href> = useCallback((url) => {
    let sp;
    let pathname;
    if (typeof url === 'string') {
      const [ p = '', s ] = url.split('?');
      pathname = p;
      sp = new URLSearchParams(s);
    } else {
      pathname = url.pathname ?? '';
      sp = cloneURLSearchParams(url.searchParams ?? new URLSearchParams());
    }
    const token = (router.searchParams ?? _searchParams).get(QueryParamKey.TOKEN);
    if (token) {
      sp.set(QueryParamKey.TOKEN, token);
    }
    const organization = (router.searchParams ?? _searchParams).get(QueryParamKey.ORGANIZATION);
    if (organization) {
      sp.set(QueryParamKey.ORGANIZATION, organization);
    }
    void _push({ pathname, searchParams: sp });
  }, [ router.searchParams, _searchParams, _push ]);
  
  const {
    appendSearchParams: appendRouterSearchParams,
    setSearchParams: setRouterSearchParams,
    deleteSearchParams: deleteRouterSearchParams,
  } = router;
  
  const appendUrlSearchParams: AppendSearchParamsType = useCallback((entries, replace) => {
    if (!isClientOnly(entries)) {
      appendRouterSearchParams?.(entries, replace);
      return;
    }
    updateUrlSearchParams((searchParams) => {
      toArray(entries).forEach(({ name, value }) => searchParams.set(name, value));
    }, replace);
  }, [ appendRouterSearchParams ]);
  
  const setUrlSearchParams: SetSearchParamsType = useCallback((entries, replace) => {
    if (!isClientOnly(entries)) {
      setRouterSearchParams?.(entries, replace);
      return;
    }
    updateUrlSearchParams((searchParams) => {
      toArray(entries).forEach(({ name, value }) => {
        searchParams.delete(name);
        toArray(value).forEach(v => searchParams.append(name, v));
      });
    }, replace);
  }, [ setRouterSearchParams ]);
  
  const deleteUrlSearchParams: DeleteSearchParamsType = useCallback((entries, replace) => {
    if (!isClientOnly(entries)) {
      deleteRouterSearchParams?.(entries, replace);
      return;
    }
    updateUrlSearchParams((searchParams) => {
      toArray(entries).forEach(({ name, value }) => {
        const remaining = value !== undefined ? searchParams.getAll(name).filter(v => v !== value) : [];
        searchParams.delete(name);
        remaining.forEach(v => searchParams.append(name, v));
      });
    }, replace);
  }, [ deleteRouterSearchParams ]);
  
  const replaceProps = useRouterStore(state => state.replaceProps);
  
  useEffect(() => {
    if (isBrowser()) {
      replaceProps({ origin: window.location.origin });
    }
  }, [ replaceProps ]);
  
  useEffect(() => {
    replaceProps(
      Object.values(router).filter(Boolean).length ? {
        ...router as RouterContextInterface,
        appendSearchParams: appendUrlSearchParams,
        setSearchParams: setUrlSearchParams,
        deleteSearchParams: deleteUrlSearchParams,
      } : {
        searchParams: _searchParams,
        appendSearchParams,
        deleteSearchParams,
        setSearchParams,
      });
  }, [
    _searchParams,
    appendSearchParams,
    appendUrlSearchParams,
    deleteSearchParams,
    deleteUrlSearchParams,
    replaceProps,
    router,
    setSearchParams,
    setUrlSearchParams,
  ]);
  
  useEffect(() => {
    replaceProps({ routeParams });
  }, [ replaceProps, routeParams ]);
  
  useEffect(() => {
    replaceProps({ pathname });
  }, [ replaceProps, pathname ]);
  
  useEffect(() => {
    replaceProps({ pushRoute: push, replaceRoute: replace, reloadRoute: reload });
  }, [ push, reload, replace, replaceProps ]);
  
  useEffect(() => {
    replaceProps({ routeParams });
  }, [ replaceProps, routeParams ]);
  
  useEffect(() => {
    replaceProps({ isLoadingRoute: isLoadingRoute || !!loaderCounter });
  }, [ isLoadingRoute, loaderCounter, replaceProps, routeParams ]);
  
  return null;
};
