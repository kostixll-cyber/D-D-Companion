import {
  Component,
  lazy,
  Suspense,
  type ComponentType,
  type ReactNode,
} from "react";

// Keep the room shell usable if a phone reconnects during an update.
class ModuleBoundary extends Component<{ children: ReactNode }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <div role="alert">
        Раздел не загрузился. Проверьте сеть и сохраните изменения в других
        разделах.{" "}
        <button onClick={() => location.reload()}>Обновить страницу</button>
      </div>
    ) : (
      this.props.children
    );
  }
}
export function deferred<P extends object>(
  load: () => Promise<ComponentType<P>>,
) {
  const Screen = lazy(async () => ({ default: await load() }));
  return function Section(props: P) {
    return (
      <ModuleBoundary>
        <Suspense fallback={<p role="status">Загрузка…</p>}>
          <Screen {...props} />
        </Suspense>
      </ModuleBoundary>
    );
  };
}
