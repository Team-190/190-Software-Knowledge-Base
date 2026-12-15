// Practice kit stand-in (platform/java-playground): the browser compiler crashes on weak references,
// and a snippet that runs once has nothing to forget.
package org.wpilib.util.container;

import java.util.Collection;
import java.util.LinkedHashSet;

public final class WeakLinkedHashSet<E> extends LinkedHashSet<E> {
  public WeakLinkedHashSet() {}

  public WeakLinkedHashSet(Collection<? extends E> collection) {
    super(collection);
  }
}
