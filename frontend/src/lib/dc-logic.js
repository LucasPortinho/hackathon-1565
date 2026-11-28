import React from "react";

/**
 * Base das telas do design. A lógica lê `this.state` logo depois de `setState`,
 * mas o React agrupa atualizações. Por isso o estado novo é gravado na hora em
 * `this.state` e também enviado ao React, sempre completo.
 */
export class DCLogic extends React.Component {
  setState(patch) {
    const next = { ...this.state, ...(typeof patch === "function" ? patch(this.state, this.props) : patch) };
    this.state = next;
    super.setState(next);
  }
}
