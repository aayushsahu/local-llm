
export async function generateUI(input){
  return `<FormContainer>
  <Stack direction="vertical" spacing="md">
    <Input label="Email" />
    <Input label="Password" type="password" />
    <Button variant="primary">${input.query}</Button>
  </Stack>
</FormContainer>`;
}
