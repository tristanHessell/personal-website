// Add a photo as src/assets/portrait.jpg (or .jpeg, .png, .webp) and it is used
// everywhere a portrait appears. Until then, visitors see initials.
const [photo] = Object.values(
  import.meta.glob<string>('../assets/portrait.{jpg,jpeg,png,webp}', {
    eager: true,
    import: 'default',
  }),
)

export function Portrait() {
  return photo ? (
    <img
      className="portrait"
      src={photo}
      alt="Tristan Hessell"
      width="320"
      height="320"
    />
  ) : (
    <div className="portrait portrait-initials" aria-hidden="true">
      TH
    </div>
  )
}
