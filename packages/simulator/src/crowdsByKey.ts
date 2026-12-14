/**
 * One crowd per key, such as a session uuid, made by `create` on first use and kept for the life
 * of the page. Closing the page closes its sockets.
 */
export function crowdsByKey<C>(create: (key: string) => C): (key: string) => C {
  const crowds = new Map<string, C>();
  return (key) => {
    let crowd = crowds.get(key);
    if (crowd === undefined) {
      crowd = create(key);
      crowds.set(key, crowd);
    }
    return crowd;
  };
}
