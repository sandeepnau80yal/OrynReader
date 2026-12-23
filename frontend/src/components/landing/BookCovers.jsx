import { useState } from "react";
import { Feather, Hourglass, Ship } from "lucide-react";
import "../../styles/book-covers.css";

const books = [
  { title: "The Odyssey", author: "Homer", icon: Ship },
  { title: "The Time Machine", author: "H. G. Wells", icon: Hourglass },
  { title: "Jane Eyre", author: "Charlotte Brontë", icon: Feather },
];

export default function BookCovers() {
  const [selected, setSelected] = useState(null);
  return (
    <div className="landing-books" role="group" aria-label="Book covers">
      {books.map(({ title, author, icon: Icon }, index) => (
        <button key={title} className="landing-book" aria-pressed={selected === index}
          onClick={() => setSelected(selected === index ? null : index)}>
          <span className="book-cloth">
            <span className="book-title">{title}</span>
            <span className="book-ornament" aria-hidden="true">
              <Icon strokeWidth={1.2} />
            </span>
            <span className="book-author">{author}</span>
          </span>
        </button>
      ))}
    </div>
  );
}
