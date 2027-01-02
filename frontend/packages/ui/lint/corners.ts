// On the Stream and the Wiki areas are square and what is pressed has one soft corner (owner's rule, 2027-01-02): each
// app's own stylesheet sets the radius tokens, so a corner length written anywhere else would stay behind when they
// change. What is round by nature says 50%.

/** What is wrong with the corners a stylesheet sets: any length that is not a token, zero or 50%. */
export function cornerOffenders(text: string) {
  return [...text.matchAll(/(?<![\w-])(border(?:-[a-z]+)*-radius|--[a-z-]*radius):\s*([^;]+);/g)]
    .filter(([, , value]) =>
      value!
        .replace(/var\(--[\w-]+(?:, (?:0|var\(--[\w-]+\)))?\)/g, "")
        .split(/\s+/)
        .some((part) => part && !/^(0|0px|50%|inherit)$/.test(part)),
    )
    .map(([, property, value]) => ` sets ${property} to ${value}`)
}
