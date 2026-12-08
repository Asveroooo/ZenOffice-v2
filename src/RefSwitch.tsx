import { ZrLayout } from './ZrLayout'
import './zr.css'

export function RefSwitch(props: { navigate: (to: string) => void }) {
  return <ZrLayout navigate={props.navigate} />
}
