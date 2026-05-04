class MinHeap {
  constructor(compare) {
    this.compare = compare;
    this.items = [];
  }

  size() {
    return this.items.length;
  }

  peek() {
    return this.items[0] ?? null;
  }

  push(value) {
    this.items.push(value);
    this.heapifyUp(this.items.length - 1);
  }

  replaceRoot(value) {
    if (this.items.length === 0) {
      this.items[0] = value;
      return;
    }

    this.items[0] = value;
    this.heapifyDown(0);
  }

  toSortedArrayDescending() {
    return [...this.items].sort((left, right) => this.compare(right, left));
  }

  heapifyUp(index) {
    let currentIndex = index;

    while (currentIndex > 0) {
      const parentIndex = Math.floor((currentIndex - 1) / 2);

      if (this.compare(this.items[currentIndex], this.items[parentIndex]) >= 0) {
        break;
      }

      [this.items[currentIndex], this.items[parentIndex]] = [
        this.items[parentIndex],
        this.items[currentIndex]
      ];

      currentIndex = parentIndex;
    }
  }

  heapifyDown(index) {
    let currentIndex = index;

    while (true) {
      const leftChildIndex = currentIndex * 2 + 1;
      const rightChildIndex = currentIndex * 2 + 2;
      let smallestIndex = currentIndex;

      if (
        leftChildIndex < this.items.length &&
        this.compare(this.items[leftChildIndex], this.items[smallestIndex]) < 0
      ) {
        smallestIndex = leftChildIndex;
      }

      if (
        rightChildIndex < this.items.length &&
        this.compare(this.items[rightChildIndex], this.items[smallestIndex]) < 0
      ) {
        smallestIndex = rightChildIndex;
      }

      if (smallestIndex === currentIndex) {
        break;
      }

      [this.items[currentIndex], this.items[smallestIndex]] = [
        this.items[smallestIndex],
        this.items[currentIndex]
      ];

      currentIndex = smallestIndex;
    }
  }
}

module.exports = {
  MinHeap
};
