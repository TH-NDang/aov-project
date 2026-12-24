import { useNavigate } from "react-router"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { ChoiceMenu } from "./choice-menu"
import "./order-menu.css"

/**
 * The order of a list behind one button that names the one in use: a row of order words would read as a row of tabs.
 */
export function OrderMenu<Order extends string>({
  orders,
  by,
  href,
}: {
  orders: { key: Order; name: string }[]
  by: Order
  href: (order: Order) => string
}) {
  const { text } = useStreamLocale()
  const navigate = useNavigate()
  const title = text("Xếp theo", "Order by")
  return (
    <ChoiceMenu
      title={title}
      align="start"
      value={by}
      choices={orders}
      onChoose={(order) => void navigate(href(order), { replace: true })}
    >
      <button type="button" className="tn-order-menu">
        <span>{title}</span>
        {orders.find(({ key }) => key === by)?.name}
        <StreamIcon name="chevronDown" size={14} />
      </button>
    </ChoiceMenu>
  )
}
